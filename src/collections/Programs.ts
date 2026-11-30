import type { CollectionConfig } from 'payload'
import { refuse } from '../lib/guards'

export const Programs: CollectionConfig = {
  slug: 'programs',
  labels: { singular: '체험', plural: '체험' },
  admin: { useAsTitle: 'name', defaultColumns: ['name', 'price', 'priceUnit', 'kind', 'visible'], group: '체험' },
  defaultSort: 'sortOrder',
  fields: [
    { name: 'name', label: '이름', type: 'text', required: true },
    { name: 'price', label: '가격 (원)', type: 'number', required: true, min: 0 },
    {
      name: 'priceUnit',
      label: '가격 단위',
      type: 'text',
      required: true,
      defaultValue: '1인',
      admin: { description: '예: 1인, 피자 1판. 가격 앞에 붙어 "피자 1판 25,000원"처럼 보입니다.' },
    },
    { name: 'durationMinutes', label: '소요 시간 (분)', type: 'number', min: 1 },
    { name: 'note', label: '한 줄 안내', type: 'text', admin: { description: '예: 한 판을 가족이 함께 만들어 나눠 먹어요' } },
    { name: 'photo', label: '사진', type: 'upload', relationTo: 'media' },
    {
      name: 'kind',
      label: '예약 방식',
      type: 'select',
      required: true,
      defaultValue: 'booking',
      options: [
        { label: '예약 페이지에서 신청 받음', value: 'booking' },
        { label: '안내만 (주말 시간표, 전화 예약)', value: 'info' },
      ],
    },
    {
      name: 'capacity',
      label: '정원 (명)',
      type: 'number',
      min: 1,
      admin: { description: '회차당 기본 정원입니다.' },
      validate: (v: number | null | undefined, { siblingData }: { siblingData: { kind?: string } }) =>
        siblingData?.kind !== 'booking' || (v ?? 0) >= 1 || '예약을 받는 체험은 정원을 적어 주세요.',
    },
    { name: 'minPeople', label: '여는 최소 인원 (명)', type: 'number', min: 1, defaultValue: 4, admin: { description: '회차에 이만큼 모이면 엽니다. 1이면 신청 즉시 열립니다.' } },
    { name: 'illustration', label: '그림 파일 (사이트용)', type: 'text', admin: { description: '예: /assets/img/ill-butter.jpg. 사진을 올리면 사진이 먼저 보입니다.' } },
    { name: 'sortOrder', label: '보이는 순서', type: 'number', defaultValue: 0 },
    { name: 'visible', label: '홈페이지에 노출', type: 'checkbox', defaultValue: true },
  ],
  hooks: {
    // Slots carry the program's name in their label: rebuild them when it changes.
    afterChange: [
      async ({ doc, previousDoc, operation, req }) => {
        if (operation === 'update' && doc.name !== previousDoc?.name)
          await req.payload.update({ collection: 'slots', where: { program: { equals: doc.id } }, data: {}, req })
      },
    ],
    beforeDelete: [
      async ({ id, req }) => {
        const { totalDocs } = await req.payload.count({ collection: 'slots', where: { program: { equals: id } }, req })
        if (totalDocs) throw refuse('신청 날짜가 있는 체험은 지울 수 없습니다. 홈페이지 노출을 끄면 숨겨집니다.')
      },
    ],
  },
}
