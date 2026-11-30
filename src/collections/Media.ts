import type { CollectionConfig } from 'payload'

export const Media: CollectionConfig = {
  slug: 'media',
  labels: { singular: '사진', plural: '사진' },
  admin: { group: '운영 설정' },
  access: { read: () => true },
  fields: [{ name: 'alt', label: '사진 설명 (화면 낭독용)', type: 'text', required: true }],
  upload: { mimeTypes: ['image/*'] },
}
