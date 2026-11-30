import type { CollectionConfig } from 'payload'
import { formatSlot, kstDay, kstInstant, TIME_RE } from '../lib/time'

export const Slots: CollectionConfig = {
  slug: 'slots',
  labels: { singular: '예약 가능 시간', plural: '예약 가능 시간' },
  admin: { useAsTitle: 'label', defaultColumns: ['label', 'program', 'capacity'], group: '체험' },
  defaultSort: 'startsAt',
  fields: [
    {
      name: 'program',
      label: '프로그램',
      type: 'relationship',
      relationTo: 'programs',
      required: true,
      filterOptions: { kind: { equals: 'instructor' } },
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
    { name: 'capacity', label: '정원 (명)', type: 'number', min: 1, admin: { description: '비우면 프로그램의 기본 정원을 씁니다.' } },
    // Derived on save so the site and the reminder job can query by KST day and instant.
    { name: 'day', type: 'text', index: true, admin: { hidden: true } },
    { name: 'startsAt', type: 'date', index: true, admin: { hidden: true } },
    { name: 'label', label: '회차', type: 'text', admin: { hidden: true } },
  ],
  hooks: {
    beforeChange: [
      async ({ data, originalDoc, req }) => {
        const date = data.date ?? originalDoc?.date
        const startTime = data.startTime ?? originalDoc?.startTime
        const programRef = data.program ?? originalDoc?.program
        const programId = typeof programRef === 'object' ? programRef.id : programRef
        const program = await req.payload.findByID({ collection: 'programs', id: programId, depth: 0, req })
        const day = kstDay(date)
        return {
          ...data,
          day,
          startsAt: kstInstant(day, startTime).toISOString(),
          label: `${formatSlot(day, startTime)} · ${program.name}`,
        }
      },
    ],
  },
}
