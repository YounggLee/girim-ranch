import { sql } from '@payloadcms/db-postgres'
import { createLocalReq, ValidationError, type Payload, type PayloadRequest } from 'payload'
import type { Program, Slot } from '../payload-types'
import { normalizePhone } from '../collections/Reservations'
import { loadFull, mailInquiry, mailReminder, mailRequested } from './emails'
import { ALLERGIES, MAX_GROUPS, MILK_BLOCK, MIN_GROUPS, REQUIRE_GUARDIAN, SESSION_TIMES } from './booking'
import { addDays, kstDay } from './time'

export type ReservationInput = {
  slotId: number
  name: string
  phone: string
  headcount: number
  childAges: string
  allergies: string[]
  allergyNote?: string
  guardianConfirmed: boolean
  privacyConsent: boolean
  marketingConsent?: boolean
}

export type FieldErrors = Partial<Record<keyof ReservationInput | 'form', string>>

export class ReservationError extends Error {
  constructor(public errors: FieldErrors) {
    super(Object.values(errors).join(' '))
  }
}

const PHONE_RE = /^01\d{8,9}$/
const HELD = ['requested', 'confirmed']
const ALLERGY_VALUES: string[] = ALLERGIES.map((a) => a.value)

const tx = (payload: Payload, id: string | number) => (payload.db as any).sessions[id].db

/** Field checks that need no database. */
export function validateInput(raw: Partial<ReservationInput>): FieldErrors {
  const e: FieldErrors = {}
  const t = (v?: string) => (v ?? '').trim()
  const allergies = raw.allergies ?? []
  if (!Number.isInteger(raw.slotId)) e.slotId = '체험 날짜를 골라 주세요.'
  if (!t(raw.name)) e.name = '보호자 이름을 적어 주세요.'
  if (!PHONE_RE.test(normalizePhone(t(raw.phone)))) e.phone = '문자를 받을 휴대폰 번호를 010-0000-0000 형식으로 적어 주세요.'
  if (!Number.isInteger(raw.headcount) || raw.headcount! < 1 || raw.headcount! > MAX_GROUPS)
    e.headcount = `체험 인원은 1명부터 ${MAX_GROUPS}명까지입니다.`
  if (!t(raw.childAges)) e.childAges = '아이 나이를 적어 주세요. 예: 6살, 8살'
  else if (t(raw.childAges).length > 100) e.childAges = '아이 나이는 100자 이내로 적어 주세요.'
  if (REQUIRE_GUARDIAN && !raw.guardianConfirmed) e.guardianConfirmed = '보호자가 함께 와야 합니다. 확인란에 표시해 주세요.'
  if (!allergies.length || allergies.some((a) => !ALLERGY_VALUES.includes(a))) e.allergies = '알레르기 항목을 하나 이상 골라 주세요. 없으면 해당 없음을 고릅니다.'
  else if (allergies.includes('milk')) e.allergies = MILK_BLOCK
  else if (allergies.includes('none') && allergies.length > 1) e.allergies = '해당 없음과 다른 항목을 함께 고를 수 없습니다.'
  else if (allergies.includes('other') && !t(raw.allergyNote)) e.allergyNote = '어떤 알레르기인지 적어 주세요.'
  if (t(raw.allergyNote).length > 200) e.allergyNote = '200자 이내로 적어 주세요.'
  if (!raw.privacyConsent) e.privacyConsent = '개인정보 수집·이용에 동의해야 신청할 수 있습니다.'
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

/** Future slots of a program that takes weekday applications, minus closed days, with groups held and capacity. */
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
  return open.map((s) => {
    const capacity = slotCapacity(s, s.program as Program)
    const h = held.get(s.id) ?? 0
    return { slot: s, held: h, capacity, left: Math.max(0, capacity - h) }
  })
}

/**
 * Creates a request for a slot. The slot row is locked for the length of the transaction,
 * so two people asking for the last seats at the same moment cannot both get them.
 */
export async function createReservation(payload: Payload, raw: Partial<ReservationInput>, now = new Date()) {
  const errors = validateInput(raw)
  if (Object.keys(errors).length) throw new ReservationError(errors)
  const input = raw as ReservationInput

  const req = await createLocalReq({}, payload)
  const transactionID = await payload.db.beginTransaction()
  if (!transactionID) throw new Error('트랜잭션을 시작할 수 없습니다.')
  req.transactionID = transactionID
  let id: number
  try {
    await tx(payload, transactionID).execute(sql`SELECT id FROM slots WHERE id = ${input.slotId} FOR UPDATE`)
    const slot = await payload.findByID({ collection: 'slots', id: input.slotId, depth: 1, req, disableErrors: true })
    if (!slot) throw new ReservationError({ slotId: '없는 날짜입니다.' })
    const program = slot.program as Program
    if (!program.visible || program.kind !== 'booking') throw new ReservationError({ slotId: '지금은 신청을 받지 않는 체험입니다.' })
    if (new Date(slot.startsAt!) <= now) throw new ReservationError({ slotId: '이미 지난 날짜입니다. 다른 날을 골라 주세요.' })
    const { totalDocs: closed } = await payload.count({ collection: 'closedDays', where: { day: { equals: slot.day } }, req })
    if (closed) throw new ReservationError({ slotId: '이날은 쉬는 날입니다. 다른 날을 골라 주세요.' })

    const left = slotCapacity(slot, program) - ((await heldSeats(payload, [slot.id], req)).get(slot.id) ?? 0)
    if (input.headcount > left)
      throw new ReservationError({ headcount: left > 0 ? `이 회차 남은 자리는 ${left}명입니다.` : '이 회차는 마감되었습니다. 다른 회차를 골라 주세요.' })

    const allergies = input.allergies as ('wheat' | 'other' | 'none')[]
    const doc = await payload.create({
      collection: 'reservations',
      data: {
        slot: slot.id,
        name: input.name.trim(),
        phone: input.phone,
        headcount: input.headcount,
        childAges: input.childAges.trim(),
        allergies,
        allergyNote: allergies.includes('other') ? input.allergyNote?.trim() : undefined,
        guardianConfirmed: Boolean(input.guardianConfirmed),
        privacyConsent: true,
        marketingConsent: Boolean(input.marketingConsent),
        status: 'requested',
      },
      req,
      overrideAccess: true,
    })
    id = doc.id
    await payload.db.commitTransaction(transactionID)
  } catch (err) {
    await payload.db.rollbackTransaction(transactionID)
    if (err instanceof ValidationError) throw new ReservationError({ form: err.message })
    throw err
  }

  try {
    await mailRequested(payload, await loadFull(payload, id))
  } catch (err) {
    payload.logger.error({ err, msg: `예약 ${id} 접수 메일 발송 실패` })
  }
  return id
}

/** Seats held on one slot now, for the "N more and it opens" prompt after a submit. */
export async function heldOn(payload: Payload, slotId: number) {
  return (await heldSeats(payload, [slotId])).get(slotId) ?? 0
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
 * A failed send releases its claim. Closed days, and bookings without an email (the page takes none), get no reminder.
 */
export async function sendReminders(payload: Payload, now = new Date()) {
  const tomorrow = addDays(kstDay(now), 1)
  const claimed = await (payload.db as any).drizzle.execute(sql`
    UPDATE reservations r SET reminded_at = now()
    FROM slots s
    WHERE r.slot_id = s.id AND s.day = ${tomorrow} AND r.status = 'confirmed' AND r.reminded_at IS NULL
      AND r.email IS NOT NULL AND r.email <> ''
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

export type InquiryInput = { kind: 'org' | 'party'; orgName: string; contact: string; headcount: number; preferredDate: string; preferredTime?: string }
export type InquiryErrors = Partial<Record<keyof InquiryInput | 'form', string>>

/** 기관·단체 문의: four fields, saved for the owner and mailed to the owner. */
export async function createInquiry(payload: Payload, raw: Partial<InquiryInput>) {
  const t = (v?: string) => (v ?? '').trim()
  const e: InquiryErrors = {}
  const party = raw.kind === 'party'
  if (raw.kind !== 'org' && !party) e.form = '문의 종류가 잘못되었습니다.'
  if (!t(raw.orgName) || t(raw.orgName).length > 100) e.orgName = party ? '모임 이름이나 대표자 이름을 적어 주세요.' : '기관명을 적어 주세요.'
  if (!/^0\d{8,10}$/.test(normalizePhone(t(raw.contact)))) e.contact = '담당자 연락처를 전화번호로 적어 주세요.'
  if (!Number.isInteger(raw.headcount) || raw.headcount! < 1 || raw.headcount! > 500) e.headcount = '인원을 숫자로 적어 주세요.'
  if (!t(raw.preferredDate) || t(raw.preferredDate).length > 100) e.preferredDate = '희망 날짜를 적어 주세요. 예: 1월 13일 수요일'
  if (party && !e.headcount && raw.headcount! < MIN_GROUPS) e.headcount = `${MIN_GROUPS}명 이상이 함께 오면 회차를 열 수 있습니다.`
  if (party && !SESSION_TIMES.includes(raw.preferredTime ?? '')) e.preferredTime = '회차를 골라 주세요.'
  if (Object.keys(e).length) return { ok: false as const, errors: e }
  const doc = await payload.create({
    collection: 'inquiries',
    data: {
      kind: party ? 'party' : 'org',
      orgName: t(raw.orgName),
      contact: t(raw.contact),
      headcount: raw.headcount!,
      preferredDate: t(raw.preferredDate),
      preferredTime: party ? (raw.preferredTime as '11:00' | '13:00' | '15:00') : undefined,
      status: 'new',
    },
    overrideAccess: true,
  })
  try {
    await mailInquiry(payload, doc)
  } catch (err) {
    payload.logger.error({ err, msg: `단체 문의 ${doc.id} 알림 메일 발송 실패` })
  }
  return { ok: true as const }
}

export type BoardCell = { id: number; day: string; time: string; held: number; capacity: number; min: number; closed: boolean }

/**
 * Everything the reservation table shows: each bookable program and its sessions from today for `weeks` weeks,
 * with seats held. Closed days come back marked, so the table can grey them out instead of hiding them.
 */
export async function bookingBoard(payload: Payload, weeks = 8, now = new Date()) {
  const from = kstDay(now)
  const to = addDays(from, weeks * 7)
  const [{ docs: programs }, { docs: closed }] = await Promise.all([
    payload.find({ collection: 'programs', where: { visible: { equals: true }, kind: { equals: 'booking' } }, sort: 'sortOrder', pagination: false, depth: 1 }),
    payload.find({ collection: 'closedDays', where: { day: { greater_than_equal: from } }, pagination: false, depth: 0 }),
  ])
  const closedDays = new Set(closed.map((c) => c.day))
  const { docs: slots } = await payload.find({
    collection: 'slots',
    where: { program: { in: programs.map((p) => p.id) }, startsAt: { greater_than: now.toISOString() }, day: { less_than: to } },
    sort: 'startsAt',
    pagination: false,
    depth: 0,
  })
  const held = await heldSeats(payload, slots.map((s) => s.id))
  return programs.map((p) => ({
    program: p,
    cells: slots
      .filter((s) => s.program === p.id)
      .map((s) => ({
        id: s.id,
        day: s.day!,
        time: s.startTime,
        held: held.get(s.id) ?? 0,
        capacity: s.capacity ?? p.capacity ?? 0,
        min: p.minPeople ?? MIN_GROUPS,
        closed: closedDays.has(s.day!),
      })) as BoardCell[],
  }))
}
