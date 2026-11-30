import type { CollectionConfig } from 'payload'

export const Kits: CollectionConfig = {
  slug: 'kits',
  labels: { singular: '셀프 키트 안내', plural: '셀프 키트 안내' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'slug'],
    group: '체험',
    description: '키트의 QR 코드는 /kit/주소 로 연결합니다.',
  },
  fields: [
    { name: 'name', label: '이름', type: 'text', required: true },
    {
      name: 'slug',
      label: '주소 (QR용)',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      admin: { description: '영문 소문자, 숫자, 하이픈만. 예: feed-kit' },
      validate: (v: string | null | undefined) => (v && /^[a-z0-9-]+$/.test(v)) || '영문 소문자, 숫자, 하이픈만 쓸 수 있습니다.',
    },
    { name: 'body', label: '안내 본문', type: 'textarea', required: true, admin: { description: '빈 줄로 문단을 나눕니다.' } },
    { name: 'photo', label: '사진', type: 'upload', relationTo: 'media' },
    {
      name: 'videoUrl',
      label: '영상 링크',
      type: 'text',
      validate: (v: string | null | undefined) => !v || /^https:\/\/\S+$/.test(v) || 'https:// 로 시작하는 주소를 적어 주세요.',
    },
    { name: 'safetyRules', label: '안전 수칙', type: 'textarea', required: true, admin: { description: '한 줄에 하나씩 적습니다.' } },
  ],
}
