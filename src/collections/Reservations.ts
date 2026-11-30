import { randomBytes } from 'crypto'
import { sql } from '@payloadcms/db-postgres'
import type { CollectionConfig } from 'payload'
import { loadFull, mailCancelledByRanch, mailConfirmed, mailRejected } from '../lib/emails'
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
  confirmed: ['cancelled', 'noShow'],
  rejected: [],
  cancelled: [],
  noShow: [],
}

export const normalizePhone = (v: string) => v.replace(/[^0-9]/g, '')

const adminOnly = ({ req }: { req: { user?: unknown } }) => Boolean(req.user)

export const Reservations: CollectionConfig = {
  slug: 'reservations',
  labels: { singular: '예약', plural: '예약' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['startsAt', 'slot', 'name', 'headcount', 'status', 'noShowHistory', 'depositPaid'],
    group: '예약',
    listSearchableFields: ['name', 'phone', 'email', 'company'],
  },
  defaultSort: '-startsAt',
  // Customer data stays behind the admin login. The public form creates through createReservation().
  access: { read: adminOnly, create: adminOnly, update: adminOnly, delete: adminOnly },
  fields: [
    { name: 'slot', label: '회차', type: 'relationship', relationTo: 'slots', required: true },
    // Copied from the slot on save so the list sorts by when the experience is.
    { name: 'startsAt', label: '체험 일시', type: 'date', index: true, admin: { readOnly: true, position: 'sidebar', date: { pickerAppearance: 'dayAndTime', displayFormat: 'M월 d일 (EEE) HH:mm' } } },
    { name: 'name', label: '이름', type: 'text', required: true },
    { name: 'phone', label: '전화', type: 'text', required: true, index: true },
    { name: 'email', label: '이메일', type: 'email', required: true },
    { name: 'headcount', label: '인원', type: 'number', required: true, min: 1 },
    {
      name: 'type',
      label: '개인·단체',
      type: 'select',
      required: true,
      defaultValue: 'individual',
      options: [
        { label: '개인', value: 'individual' },
        { label: '단체', value: 'group' },
      ],
    },
    { name: 'company', label: '회사명', type: 'text', admin: { condition: (d) => d?.type === 'group' } },
    { name: 'contactPerson', label: '담당자', type: 'text', admin: { condition: (d) => d?.type === 'group' } },
    { name: 'request', label: '요청 사항', type: 'textarea' },
    {
      name: 'status',
      label: '상태',
      type: 'select',
      required: true,
      defaultValue: 'requested',
      options: [...STATUSES],
      index: true,
      admin: { position: 'sidebar', description: '확정·거절·취소로 바꾸면 고객에게 메일이 갑니다.' },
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
    { name: 'depositPaid', label: '예약금 입금 확인', type: 'checkbox', defaultValue: false, admin: { position: 'sidebar' } },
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
