import type { CollectionConfig } from 'payload'
import { heldCount, refuse } from '../lib/guards'
import { kstDay } from '../lib/time'

export const ClosedDays: CollectionConfig = {
  slug: 'closedDays',
  labels: { singular: '휴무일', plural: '휴무일' },
  admin: { useAsTitle: 'day', defaultColumns: ['day', 'reason'], group: '운영 설정' },
  defaultSort: '-day',
  fields: [
    { name: 'date', label: '날짜', type: 'date', required: true, admin: { date: { pickerAppearance: 'dayOnly', displayFormat: 'yyyy-MM-dd' } } },
    { name: 'reason', label: '사유', type: 'text' },
    { name: 'day', label: '날짜 (자동)', type: 'text', index: true, unique: true, admin: { readOnly: true, hidden: true } },
  ],
  hooks: {
    beforeChange: [
      async ({ data, originalDoc, req }) => {
        const day = kstDay(data.date ?? originalDoc?.date)
        const n = day !== originalDoc?.day ? await heldCount(req, { day }) : 0
        if (n) throw refuse(`이날 신청·확정된 예약이 ${n}건 있습니다. 예약을 거절하거나 취소해 고객에게 알린 뒤 휴무일로 정해 주세요.`)
        return { ...data, day }
      },
    ],
  },
}
