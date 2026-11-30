import type { CollectionConfig } from 'payload'
import { kstDay } from '../lib/time'

export const ClosedDays: CollectionConfig = {
  slug: 'closedDays',
  labels: { singular: '휴무일', plural: '휴무일' },
  admin: { useAsTitle: 'day', defaultColumns: ['day', 'reason'], group: '체험' },
  defaultSort: '-day',
  fields: [
    { name: 'date', label: '날짜', type: 'date', required: true, admin: { date: { pickerAppearance: 'dayOnly', displayFormat: 'yyyy-MM-dd' } } },
    { name: 'reason', label: '사유', type: 'text' },
    { name: 'day', label: '날짜 (자동)', type: 'text', index: true, unique: true, admin: { readOnly: true, hidden: true } },
  ],
  hooks: {
    beforeChange: [({ data, originalDoc }) => ({ ...data, day: kstDay(data.date ?? originalDoc?.date) })],
  },
}
