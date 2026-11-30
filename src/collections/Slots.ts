import type { CollectionConfig } from 'payload'
import { heldCount, refuse } from '../lib/guards'
import { formatSlot, kstDay, kstInstant, TIME_RE } from '../lib/time'

export const Slots: CollectionConfig = {
  slug: 'slots',
  labels: { singular: '회차', plural: '회차 열기·닫기' },
  admin: { useAsTitle: 'label', defaultColumns: ['label', 'program', 'capacity', 'blocked', 'blockNote'], group: '예약 관리' },
  defaultSort: 'startsAt',
  fields: [
    {
      name: 'program',
      label: '프로그램',
      type: 'relationship',
      relationTo: 'programs',
      required: true,
      filterOptions: { kind: { equals: 'booking' } },
    },
    { name: 'date', label: '날짜', type: 'date', required: true, admin: { date: { pickerAppearance: 'dayOnly', displayFormat: 'yyyy-MM-dd' } } },
    {
      name: 'startTime',
      label: '시작 시각',
      type: 'text',
      required: true,
      admin: { placeholder: '10:00', description: '24시간 형식, 예: 14:30' },
      validate: (v: string | null | undefined) => (v && TIME_RE.test(v)) || '시각은 14:30 형식으로 적어 주세요.',
    },
    { name: 'capacity', label: '정원 (명)', type: 'number', min: 0, admin: { description: '비우면 체험의 기본 정원을 씁니다. 0이면 마감입니다.' } },
    {
      name: 'blocked',
      label: '온라인 예약 막기',
      type: 'checkbox',
      defaultValue: false,
      admin: { description: '전화로 받은 단체 예약 등으로 이 회차를 예약 페이지에서 마감으로 보입니다. 이미 들어온 신청은 그대로 둡니다. 목록에서 여러 회차를 골라 한 번에 바꿀 수 있습니다.' },
    },
    { name: 'blockNote', label: '막은 이유 (직원만 봄)', type: 'text', admin: { placeholder: '예: 해님유치원 단체 20명, 전화 예약', condition: (data) => Boolean(data?.blocked) } },
    // Derived on save so the site and the reminder job can query by KST day and instant.
    { name: 'day', type: 'text', index: true, admin: { hidden: true } },
    { name: 'startsAt', type: 'date', index: true, admin: { hidden: true } },
    { name: 'label', label: '회차', type: 'text', admin: { hidden: true } },
  ],
  hooks: {
    beforeChange: [
      async ({ data, originalDoc, operation, req }) => {
        const date = data.date ?? originalDoc?.date
        const startTime = data.startTime ?? originalDoc?.startTime
        const programRef = data.program ?? originalDoc?.program
        const programId = typeof programRef === 'object' ? programRef.id : programRef
        const program = await req.payload.findByID({ collection: 'programs', id: programId, depth: 0, req })
        const day = kstDay(date)
        // Moving a booked session would change it under people who already asked for it.
        if (operation === 'update' && (day !== originalDoc.day || startTime !== originalDoc.startTime) && (await heldCount(req, { slotId: originalDoc.id })))
          throw refuse('신청·확정된 예약이 있는 시간은 옮길 수 없습니다. 예약을 거절하거나 취소한 뒤 바꿔 주세요.')
        return {
          ...data,
          day,
          startsAt: kstInstant(day, startTime).toISOString(),
          label: `${formatSlot(day, startTime)} · ${program.name}`,
        }
      },
    ],
    beforeDelete: [
      async ({ id, req }) => {
        const { totalDocs } = await req.payload.count({ collection: 'reservations', where: { slot: { equals: id } }, req, overrideAccess: true })
        if (totalDocs) throw refuse('예약 기록이 있는 시간은 지울 수 없습니다. 정원을 0으로 바꾸면 마감됩니다.')
      },
    ],
  },
}
