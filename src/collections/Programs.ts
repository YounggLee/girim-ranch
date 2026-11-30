import type { CollectionConfig } from 'payload'

export const Programs: CollectionConfig = {
  slug: 'programs',
  labels: { singular: '프로그램', plural: '프로그램' },
  admin: { useAsTitle: 'name', defaultColumns: ['name', 'kind', 'price', 'visible'], group: '체험' },
  fields: [
    { name: 'name', label: '이름', type: 'text', required: true },
    { name: 'description', label: '설명', type: 'textarea', required: true },
    { name: 'price', label: '가격 (원, 1인)', type: 'number', required: true, min: 0 },
    { name: 'durationMinutes', label: '소요 시간 (분)', type: 'number', required: true, min: 1 },
    { name: 'capacity', label: '정원 (명)', type: 'number', min: 1, admin: { description: '강사 체험의 회차당 기본 정원입니다.' } },
    { name: 'photo', label: '사진', type: 'upload', relationTo: 'media' },
    {
      name: 'kind',
      label: '구분',
      type: 'select',
      required: true,
      defaultValue: 'instructor',
      options: [
        { label: '강사 체험 (예약)', value: 'instructor' },
        { label: '셀프 체험 (현장 구매)', value: 'self' },
      ],
    },
    { name: 'visible', label: '홈페이지에 노출', type: 'checkbox', defaultValue: true },
  ],
}
