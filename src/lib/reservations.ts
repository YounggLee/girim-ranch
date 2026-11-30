import { sql } from '@payloadcms/db-postgres'
import { createLocalReq, ValidationError, type Payload, type PayloadRequest } from 'payload'
import type { Program, Slot } from '../payload-types'
import { normalizePhone } from '../collections/Reservations'
import { loadFull, mailReminder, mailRequested } from './emails'
import { getSettings } from './site'
import { addDays, kstDay } from './time'

export type ReservationInput = {
  slotId: number
  name: string
  phone: string
  email: string
  headcount: number
  type: 'individual' | 'group'
  company?: string
  contactPerson?: string
  request?: string
}

export type FieldErrors = Partial<Record<keyof ReservationInput | 'form', string>>

export class ReservationError extends Error {
  constructor(public errors: FieldErrors) {
    super(Object.values(errors).join(' '))
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_RE = /^0\d{8,10}$/
const HELD = ['requested', 'confirmed']

const tx = (payload: Payload, id: string | number) => (payload.db as any).sessions[id].db

/** Field checks that need no database. */
export function validateInput(raw: Partial<ReservationInput>): FieldErrors {
  const e: FieldErrors = {}
  const t = (v?: string) => (v ?? '').trim()
  if (!Number.isInteger(raw.slotId)) e.slotId = '체험 시간을 골라 주세요.'
  if (!t(raw.name)) e.name = '이름을 적어 주세요.'
  if (!PHONE_RE.test(normalizePhone(t(raw.phone)))) e.phone = '전화번호를 010-0000-0000 형식으로 적어 주세요.'
  if (!EMAIL_RE.test(t(raw.email))) e.email = '이메일 주소를 확인해 주세요.'
  if (!Number.isInteger(raw.headcount) || raw.headcount! < 1) e.headcount = '인원은 1명 이상입니다.'
  if (raw.type !== 'individual' && raw.type !== 'group') e.type = '개인 또는 단체를 골라 주세요.'
  if (raw.type === 'group') {
    if (!t(raw.company)) e.company = '회사명(단체명)을 적어 주세요.'
    if (!t(raw.contactPerson)) e.contactPerson = '담당자 이름을 적어 주세요.'
  }
  if (t(raw.request).length > 1000) e.request = '요청 사항은 1000자 이내로 적어 주세요.'
  return e
}

/** Seats held per slot: requested + confirmed headcount. With req, it reads inside that transaction. */
export async function heldSeats(payload: Payload, slotIds: number[], req?: PayloadRequest) {
  const held = new Map<number, number>()
  if (!slotIds.length) return held
  const { docs } = await payload.find({
    collection: 'reservations',
    where: { slot: { in: slotIds }, status: { in: HELD } },
    pagination: false,
    depth: 0,
    select: { slot: true, headcount: true },
    overrideAccess: true,
    req,
  })
  for (const r of docs) held.set(r.slot as number, (held.get(r.slot as number) ?? 0) + r.headcount)
  return held
}

export const slotCapacity = (slot: Slot, program: Program) => slot.capacity ?? program.capacity ?? 0

/** Future slots of a visible instructor program, minus closed days, with seats left. */
export async function openSlots(payload: Payload, programId: number, now = new Date()) {
  const [{ docs: slots }, { docs: closed }] = await Promise.all([
    payload.find({
      collection: 'slots',
      where: { program: { equals: programId }, startsAt: { greater_than: now.toISOString() } },
      sort: 'startsAt',
      pagination: false,
      depth: 1,
    }),
    payload.find({ collection: 'closedDays', where: { day: { greater_than_equal: kstDay(now) } }, pagination: false, depth: 0 }),
  ])
  const closedDays = new Set(closed.map((c) => c.day))
  const open = slots.filter((s) => !closedDays.has(s.day!))
  const held = await heldSeats(payload, open.map((s) => s.id))
  return open.map((s) => ({ slot: s, left: Math.max(0, slotCapacity(s, s.program as Program) - (held.get(s.id) ?? 0)) }))
}

/**
 * Creates a request for a slot. The slot row is locked for the length of the transaction,
 * so two people asking for the last seats at the same moment cannot both get them.
 */
export async function createReservation(payload: Payload, raw: Partial<ReservationInput>, now = new Date()) {
  const errors = validateInput(raw)
  if (Object.keys(errors).length) throw new ReservationError(errors)
  const input = raw as ReservationInput
  // Read before the transaction: a second pool connection inside it could starve the pool under load.
  const settings = await getSettings(payload)

  const req = await createLocalReq({}, payload)
  const transactionID = await payload.db.beginTransaction()
  if (!transactionID) throw new Error('트랜잭션을 시작할 수 없습니다.')
  req.transactionID = transactionID
  let id: number
  try {
    await tx(payload, transactionID).execute(sql`SELECT id FROM slots WHERE id = ${input.slotId} FOR UPDATE`)
    const slot = await payload.findByID({ collection: 'slots', id: input.slotId, depth: 1, req, disableErrors: true })
    if (!slot) throw new ReservationError({ slotId: '없는 체험 시간입니다.' })
    const program = slot.program as Program
    if (!program.visible || program.kind !== 'instructor') throw new ReservationError({ slotId: '지금은 예약을 받지 않는 프로그램입니다.' })
    if (new Date(slot.startsAt!) <= now) throw new ReservationError({ slotId: '이미 지난 시간입니다. 다른 시간을 골라 주세요.' })
    const { totalDocs: closed } = await payload.count({ collection: 'closedDays', where: { day: { equals: slot.day } }, req })
    if (closed) throw new ReservationError({ slotId: '이날은 목장 휴무일입니다. 다른 날을 골라 주세요.' })

    if (settings.groupThreshold && input.headcount >= settings.groupThreshold && input.type !== 'group')
      throw new ReservationError({ type: `${settings.groupThreshold}명 이상은 단체로 신청해 주세요.` })

    const left = slotCapacity(slot, program) - ((await heldSeats(payload, [slot.id], req)).get(slot.id) ?? 0)
    if (input.headcount > left)
      throw new ReservationError({ headcount: left > 0 ? `남은 자리는 ${left}명입니다.` : '이 시간은 자리가 다 찼습니다.' })

    const group = input.type === 'group'
    const doc = await payload.create({
      collection: 'reservations',
      data: {
        slot: slot.id,
        name: input.name.trim(),
        phone: input.phone,
        email: input.email.trim(),
        headcount: input.headcount,
        type: input.type,
        company: group ? input.company?.trim() : undefined,
        contactPerson: group ? input.contactPerson?.trim() : undefined,
        request: input.request?.trim() || undefined,
        status: 'requested',
      },
      req,
      overrideAccess: true,
    })
    id = doc.id
    await payload.db.commitTransaction(transactionID)
  } catch (err) {
    await payload.db.rollbackTransaction(transactionID)
    // Payload's email rule is stricter than EMAIL_RE (no "..", an ASCII domain): show it under the email field.
    if (err instanceof ValidationError) {
      const email = err.data.errors.some((e) => e.path === 'email')
      throw new ReservationError(email ? { email: '이메일 주소를 확인해 주세요.' } : { form: err.message })
    }
    throw err
  }

  try {
    await mailRequested(payload, await loadFull(payload, id))
  } catch (err) {
    payload.logger.error({ err, msg: `예약 ${id} 접수 메일 발송 실패` })
  }
  return id
}

const TOKEN_RE = /^[a-f0-9]{64}$/

export async function findByToken(payload: Payload, token: string) {
  if (!TOKEN_RE.test(token)) return null
  const { docs } = await payload.find({
    collection: 'reservations',
    where: { cancelToken: { equals: token } },
    limit: 1,
    depth: 2,
    overrideAccess: true,
  })
  return docs[0] ?? null
}

export const canCancel = (r: { status: string; slot: unknown }, now = new Date()) =>
  HELD.includes(r.status) && new Date((r.slot as Slot).startsAt!) > now

export async function cancelByToken(payload: Payload, token: string, now = new Date()) {
  const r = await findByToken(payload, token)
  if (!r) return { ok: false as const, reason: 'notFound' as const }
  if (!canCancel(r, now)) return { ok: false as const, reason: 'notCancellable' as const, status: r.status }
  // One conditional UPDATE, so an owner's confirm landing at the same moment cannot resurrect a cancelled booking.
  const res = await (payload.db as any).drizzle.execute(sql`
    UPDATE reservations SET status = 'cancelled', updated_at = now()
    WHERE cancel_token = ${token} AND status IN ('requested', 'confirmed') RETURNING id`)
  if (!res.rows.length) return { ok: false as const, reason: 'notCancellable' as const, status: r.status }
  return { ok: true as const }
}

/**
 * Mails tomorrow's confirmed customers once. Each row is claimed with an atomic UPDATE on
 * reminded_at before its mail goes out, so overlapping or repeated cron calls never double-send.
 * A failed send releases its claim. Closed days get no reminder.
 */
export async function sendReminders(payload: Payload, now = new Date()) {
  const tomorrow = addDays(kstDay(now), 1)
  const claimed = await (payload.db as any).drizzle.execute(sql`
    UPDATE reservations r SET reminded_at = now()
    FROM slots s
    WHERE r.slot_id = s.id AND s.day = ${tomorrow} AND r.status = 'confirmed' AND r.reminded_at IS NULL
      AND NOT EXISTS (SELECT 1 FROM closed_days c WHERE c.day = s.day)
    RETURNING r.id`)
  const ids: number[] = claimed.rows.map((row: { id: number }) => row.id)
  let failed = 0
  for (const id of ids) {
    try {
      await mailReminder(payload, await loadFull(payload, id))
    } catch (err) {
      failed++
      // Release the claim so a later run retries this one.
      await (payload.db as any).drizzle.execute(sql`UPDATE reservations SET reminded_at = NULL WHERE id = ${id}`)
      payload.logger.error({ err, msg: `예약 ${id} 리마인드 발송 실패` })
    }
  }
  return { day: tomorrow, sent: ids.length - failed, failed }
}
