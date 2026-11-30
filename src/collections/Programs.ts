import { sql } from '@payloadcms/db-postgres'
import type { CollectionConfig, PayloadRequest } from 'payload'
import { seasonDays, TIME_OPTIONS } from '../lib/booking'
import { dbOf, refuse } from '../lib/guards'
import { kstDay } from '../lib/time'

const timesOf = (doc?: { sessionTimes?: string[] | null } | null) => doc?.sessionTimes ?? []

/**
 * Brings this program's upcoming slots in line with its times: adds the missing ones on every day it runs, and
 * drops future slots at a removed time that nobody ever applied to. Slots with reservation history stay; the site
 * hides them because their time is no longer listed.
 */
async function syncSlots(req: PayloadRequest, programId: number, times: string[], removed: string[]) {
  const today = kstDay(new Date())
  const db = await dbOf(req)
  const { rows } = await db.execute(sql`SELECT DISTINCT day FROM slots WHERE program_id = ${programId} AND day >= ${today}`)
  const days = [...new Set([...rows.map((r: { day: string }) => r.day), ...seasonDays().filter((d) => d >= today)])].sort()
  const { docs: existing } = await req.payload.find({
    collection: 'slots',
    where: { program: { equals: programId }, day: { greater_than_equal: today } },
    pagination: false,
    depth: 0,
    select: { day: true, startTime: true },
    req,
  })
  const have = new Set(existing.map((s) => `${s.day} ${s.startTime}`))
  for (const day of days)
    for (const startTime of times)
      if (!have.has(`${day} ${startTime}`))
        await req.payload.create({ collection: 'slots', data: { program: programId, date: `${day}T03:00:00.000Z`, startTime }, req })
  if (removed.length)
    await db.execute(sql`
      DELETE FROM slots s WHERE s.program_id = ${programId} AND s.day >= ${today}
        AND s.start_time IN (${sql.join(removed.map((t) => sql`${t}`), sql`, `)})
        AND NOT EXISTS (SELECT 1 FROM reservations r WHERE r.slot_id = s.id)`)
}

export const Programs: CollectionConfig = {
  slug: 'programs',
  labels: { singular: '체험', plural: '체험 프로그램·가격' },
  admin: { useAsTitle: 'name', defaultColumns: ['name', 'price', 'priceUnit', 'kind', 'visible'], group: '운영 설정' },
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
    {
      name: 'sessionTimes',
      label: '운영 회차',
      type: 'select',
      hasMany: true,
      options: TIME_OPTIONS.map((t) => ({ label: t, value: t })),
      admin: {
        description:
          '이 체험을 여는 시각입니다. 바꾸고 저장하면 앞으로의 날짜에 새 시각의 회차가 생기고, 뺀 시각의 회차는 예약 페이지에서 사라집니다. 비우면 등록된 회차를 모두 보여 줍니다.',
      },
    },
    { name: 'minPeople', label: '여는 최소 인원 (명)', type: 'number', min: 1, defaultValue: 4, admin: { description: '회차에 이만큼 모이면 엽니다. 1이면 신청 즉시 열립니다.' } },
    { name: 'illustration', label: '그림 파일 (사이트용)', type: 'text', admin: { description: '예: /assets/img/ill-butter.jpg. 사진을 올리면 사진이 먼저 보입니다.' } },
    { name: 'sortOrder', label: '보이는 순서', type: 'number', defaultValue: 0 },
    { name: 'visible', label: '홈페이지에 노출', type: 'checkbox', defaultValue: true },
  ],
  hooks: {
    beforeChange: [
      // A time with live bookings ahead cannot be taken away from under them.
      async ({ data, originalDoc, operation, req }) => {
        if (operation !== 'update' || !data.sessionTimes) return data
        const removed = timesOf(originalDoc).filter((t) => !data.sessionTimes.includes(t))
        if (!removed.length) return data
        const db = await dbOf(req)
        const { rows } = await db.execute(sql`
          SELECT DISTINCT s.start_time AS t FROM slots s JOIN reservations r ON r.slot_id = s.id
          WHERE s.program_id = ${originalDoc.id} AND s.day >= ${kstDay(new Date())}
            AND s.start_time IN (${sql.join(removed.map((t) => sql`${t}`), sql`, `)}) AND r.status IN ('requested', 'confirmed')`)
        if (rows.length)
          throw refuse(`${rows.map((r: { t: string }) => r.t).join(', ')} 회차에 신청·확정된 예약이 있어 뺄 수 없습니다. 예약을 옮기거나 취소한 뒤 바꿔 주세요.`)
        return data
      },
    ],
    // Slots carry the program's name in their label: rebuild them when it changes.
    afterChange: [
      async ({ doc, previousDoc, operation, req }) => {
        if (operation === 'update' && doc.name !== previousDoc?.name)
          await req.payload.update({ collection: 'slots', where: { program: { equals: doc.id } }, data: {}, req })
      },
      async ({ doc, previousDoc, operation, req }) => {
        const before = timesOf(previousDoc)
        const after = timesOf(doc)
        if (operation !== 'update' || doc.kind !== 'booking' || (before.length === after.length && after.every((t) => before.includes(t)))) return
        await syncSlots(req, doc.id, after, before.filter((t) => !after.includes(t)))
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
