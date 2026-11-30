import { randomBytes } from 'crypto'
import { sql } from '@payloadcms/db-postgres'
import type { CollectionConfig, PayloadRequest } from 'payload'
import { loadFull, mailCancelledByRanch, mailConfirmed, mailRejected } from '../lib/emails'
import { ALLERGIES } from '../lib/booking'
import { dbOf, refuse } from '../lib/guards'

export const STATUSES = [
  { label: '신청', value: 'requested' },
  { label: '확정', value: 'confirmed' },
  { label: '거절', value: 'rejected' },
  { label: '취소 (고객)', value: 'cancelled' },
  { label: '노쇼', value: 'noShow' },
] as const

const NEXT: Record<string, string[]> = {
  requested: ['confirmed', 'rejected', 'cancelled'],
  confirmed: ['rejected', 'cancelled', 'noShow'], // online bookings start confirmed, so staff can still turn one down
  rejected: [],
  cancelled: [],
  noShow: [],
}

export const normalizePhone = (v: string) => v.replace(/[^0-9]/g, '')

const adminOnly = ({ req }: { req: { user?: unknown } }) => Boolean(req.user)
const HELD = ['requested', 'confirmed']

/**
 * Staff edits get the same seat check as public bookings: creating, moving to another session, raising the
 * headcount or putting a booking back into a held status locks the session row and counts the others.
 */
async function guardCapacity({ data, operation, originalDoc, req, slotId }: { data: any; operation: string; originalDoc: any; req: PayloadRequest; slotId?: number }) {
  const status = data.status ?? originalDoc?.status ?? 'requested'
  const headcount = Number(data.headcount ?? originalDoc?.headcount ?? 0)
  const oldSlot = typeof originalDoc?.slot === 'object' ? originalDoc?.slot?.id : originalDoc?.slot
  const grows =
    operation === 'create' ||
    slotId !== oldSlot ||
    headcount > Number(originalDoc?.headcount ?? 0) ||
    (HELD.includes(status) && !HELD.includes(originalDoc?.status))
  if (!slotId || !HELD.includes(status) || !grows) return
  const db = await dbOf(req)
  await db.execute(sql`SELECT id FROM slots WHERE id = ${slotId} FOR UPDATE`)
  const { rows } = await db.execute(sql`
    SELECT coalesce(s.capacity, p.capacity, 0) AS cap,
      coalesce((SELECT sum(r.headcount) FROM reservations r WHERE r.slot_id = s.id AND r.status IN ('requested', 'confirmed') AND r.id <> ${originalDoc?.id ?? 0}), 0)::int AS held
    FROM slots s JOIN programs p ON p.id = s.program_id WHERE s.id = ${slotId}`)
  const left = Number(rows[0]?.cap ?? 0) - Number(rows[0]?.held ?? 0)
  if (headcount > left) throw refuse(left > 0 ? `이 회차 남은 자리는 ${left}명입니다.` : '이 회차는 자리가 다 찼습니다.')
}

export const Reservations: CollectionConfig = {
  slug: 'reservations',
  labels: { singular: '예약 신청', plural: '예약 신청' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['startsAt', 'name', 'phone', 'headcount', 'childAges', 'allergies', 'status', 'noShowHistory'],
    group: '예약',
    listSearchableFields: ['name', 'phone'],
  },
  defaultSort: '-startsAt',
  // Customer data stays behind the admin login. The public form creates through createReservation().
  access: { read: adminOnly, create: adminOnly, update: adminOnly, delete: adminOnly },
  fields: [
    { name: 'slot', label: '회차', type: 'relationship', relationTo: 'slots', required: true },
    // Copied from the slot on save so the list sorts by when the experience is.
    { name: 'startsAt', label: '체험 일시', type: 'date', index: true, admin: { readOnly: true, position: 'sidebar', date: { pickerAppearance: 'dayAndTime', displayFormat: 'M월 d일 (EEE) HH:mm' } } },
    { name: 'name', label: '보호자 이름', type: 'text', required: true },
    { name: 'phone', label: '휴대폰', type: 'text', required: true, index: true },
    { name: 'headcount', label: '체험 인원 (명)', type: 'number', required: true, min: 1 },
    { name: 'childAges', label: '체험하는 아이 나이', type: 'text', required: true, admin: { description: '예: 6살, 8살. 아이 실명은 받지 않습니다.' } },
    {
      name: 'allergies',
      label: '알레르기',
      type: 'select',
      hasMany: true,
      required: true,
      options: ALLERGIES.filter((a) => a.value !== 'milk').map((a) => ({ label: a.label, value: a.value })),
      admin: { description: '우유·유제품 알레르기가 있으면 신청을 받지 않습니다.' },
    },
    { name: 'allergyNote', label: '그 밖의 알레르기 내용', type: 'text' },
    { name: 'guardianConfirmed', label: '보호자 동반 확인', type: 'checkbox', defaultValue: false },
    { name: 'privacyConsent', label: '개인정보 수집·이용 동의 (필수)', type: 'checkbox', defaultValue: false },
    { name: 'marketingConsent', label: '체험 소식 안내 동의 (선택)', type: 'checkbox', defaultValue: false },
    { name: 'email', label: '이메일', type: 'email', admin: { description: '받지 않는 항목입니다. 관리자가 적어 두면 확정·거절 메일이 갑니다.' } },
    {
      name: 'status',
      label: '상태',
      type: 'select',
      required: true,
      defaultValue: 'requested',
      options: [...STATUSES],
      index: true,
      admin: { position: 'sidebar', description: '확정 여부는 전날 저녁 문자로 알립니다. 이메일이 있는 예약만 메일도 갑니다.' },
    },
    {
      name: 'noShowHistory',
      label: '노쇼 이력',
      type: 'text',
      virtual: true,
      admin: { position: 'sidebar', readOnly: true },
      hooks: {
        afterRead: [
          async ({ siblingData, req }) => {
            if (!req.user || !siblingData?.phone) return null
            const { totalDocs } = await req.payload.count({
              collection: 'reservations',
              where: { phone: { equals: siblingData.phone }, status: { equals: 'noShow' }, id: { not_equals: siblingData.id } },
              req,
            })
            return totalDocs ? `⚠ 같은 전화번호로 노쇼 ${totalDocs}회` : '없음'
          },
        ],
      },
    },
    { name: 'remindedAt', label: '리마인드 발송 시각', type: 'date', admin: { position: 'sidebar', readOnly: true, date: { pickerAppearance: 'dayAndTime' } } },
    { name: 'cancelToken', type: 'text', unique: true, index: true, admin: { hidden: true }, access: { read: adminOnly } },
  ],
  hooks: {
    beforeValidate: [({ data }) => (data?.phone ? { ...data, phone: normalizePhone(data.phone) } : data)],
    beforeChange: [
      async ({ data, operation, originalDoc, req }) => {
        const slotRef = data.slot ?? originalDoc?.slot
        const slotId = typeof slotRef === 'object' ? slotRef?.id : slotRef
        if (slotId && (operation === 'create' || slotId !== (typeof originalDoc?.slot === 'object' ? originalDoc.slot.id : originalDoc?.slot))) {
          const slot = await req.payload.findByID({ collection: 'slots', id: slotId, depth: 0, req, disableErrors: true })
          data.startsAt = slot?.startsAt ?? null
        }
        await guardCapacity({ data, operation, originalDoc, req, slotId })
        if (operation === 'create') return { ...data, cancelToken: randomBytes(32).toString('hex') }
        if (!data.status || data.status === originalDoc?.status) return data
        // Read the status under a row lock: a customer's cancel may have landed since this form was opened.
        const { rows } = await (await dbOf(req)).execute(sql`SELECT status FROM reservations WHERE id = ${originalDoc.id} FOR UPDATE`)
        const from = rows[0]?.status as string
        if (data.status !== from && !NEXT[from]?.includes(data.status)) {
          const name = (v: string) => STATUSES.find((s) => s.value === v)?.label
          throw refuse(`지금 상태 '${name(from)}'에서 '${name(data.status)}'(으)로 바꿀 수 없습니다. 화면을 새로 고쳐 확인해 주세요.`)
        }
        return data
      },
    ],
    afterChange: [
      async ({ doc, previousDoc, operation, req }) => {
        if (operation !== 'update' || doc.status === previousDoc?.status) return
        // A customer's own cancel goes through cancelByToken, not this hook, so 'cancelled' here is the ranch's.
        const mail = { confirmed: mailConfirmed, rejected: mailRejected, cancelled: mailCancelledByRanch }[doc.status as string]
        if (!mail) return
        try {
          await mail(req.payload, await loadFull(req.payload, doc.id, req))
        } catch (err) {
          req.payload.logger.error({ err, msg: `예약 ${doc.id} 상태 메일 발송 실패` })
        }
      },
    ],
  },
}
