import type { CollectionConfig } from 'payload'
import { SESSION_TIMES } from '../lib/booking'

const adminOnly = ({ req }: { req: { user?: unknown } }) => Boolean(req.user)

/** 기관·단체 문의: the short form at the foot of the page. Created only through createInquiry(). */
export const Inquiries: CollectionConfig = {
  slug: 'inquiries',
  labels: { singular: '단체·모임 문의', plural: '단체·모임 문의' },
  admin: { useAsTitle: 'orgName', defaultColumns: ['kind', 'orgName', 'contact', 'headcount', 'preferredDate', 'preferredTime', 'status'], group: '예약' },
  defaultSort: '-createdAt',
  access: { read: adminOnly, create: adminOnly, update: adminOnly, delete: adminOnly },
  fields: [
    {
      name: 'kind',
      label: '종류',
      type: 'select',
      required: true,
      defaultValue: 'org',
      options: [
        { label: '기관·단체 문의', value: 'org' },
        { label: '우리 모임으로 회차 열기', value: 'party' },
      ],
    },
    { name: 'orgName', label: '기관명·모임 이름', type: 'text', required: true },
    { name: 'contact', label: '담당자 연락처', type: 'text', required: true },
    { name: 'headcount', label: '인원', type: 'number', required: true, min: 1 },
    { name: 'preferredDate', label: '희망 날짜', type: 'text', required: true },
    { name: 'preferredTime', label: '희망 회차', type: 'select', options: SESSION_TIMES.map((t) => ({ label: t, value: t })) },
    {
      name: 'status',
      label: '처리',
      type: 'select',
      defaultValue: 'new',
      options: [
        { label: '새 문의', value: 'new' },
        { label: '연락함', value: 'contacted' },
      ],
      admin: { position: 'sidebar' },
    },
  ],
}
