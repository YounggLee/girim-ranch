/**
 * Data for a fresh database: `pnpm seed`.
 * Prices are the owner's (meeting 2026-11-30). Session times and group limits come from src/lib/booking.ts.
 * Refuses to run when programs already exist, so it never mixes into real data.
 */
import path from 'path'
import { fileURLToPath } from 'url'
import { getPayload } from 'payload'
import config from './payload.config'
import { MAX_GROUPS, MILKSHOP_PHONE, SESSION_MINUTES, recruitSessions } from './lib/booking'

const dirname = path.dirname(fileURLToPath(import.meta.url))
const img = (f: string) => path.resolve(dirname, '../public/assets/img', f)
// Noon KST of a day, the way the admin date picker stores a day.
const noon = (day: string) => `${day}T03:00:00.000Z`

const payload = await getPayload({ config })

const { totalDocs } = await payload.count({ collection: 'programs' })
if (totalDocs > 0) {
  payload.logger.warn('체험이 이미 있어서 시드를 건너뜁니다. 빈 DB에서만 실행합니다.')
  process.exit(0)
}

const media = async (file: string, alt: string) => (await payload.create({ collection: 'media', data: { alt }, filePath: img(file) })).id

const butter = await payload.create({
  collection: 'programs',
  data: {
    name: '버터 만들기',
    price: 15000,
    priceUnit: '1인',
    durationMinutes: SESSION_MINUTES,
    note: '아이가 먼저 흔들고 보호자가 이어받아 완성해요',
    kind: 'booking',
    capacity: MAX_GROUPS,
    sortOrder: 1,
    visible: true,
    photo: await media('photo-f94666350-1200.jpg', '손에 든 컵으로 양에게 사료를 먹이는 모습'),
  },
})
await payload.create({
  collection: 'programs',
  data: { name: '아이스크림 만들기', price: 10000, priceUnit: '1인', kind: 'info', sortOrder: 2, visible: true },
})
await payload.create({
  collection: 'programs',
  data: { name: '화덕피자 만들기', price: 25000, priceUnit: '피자 1판', note: '한 판을 가족이 함께 만들어 나눠 먹어요', kind: 'info', sortOrder: 3, visible: true },
})

const sessions = recruitSessions()
for (const { day, time } of sessions) await payload.create({ collection: 'slots', data: { program: butter.id, date: noon(day), startTime: time } })

await payload.updateGlobal({
  slug: 'siteSettings',
  data: {
    noticeVisible: false,
    weekendInfo: '주말에는 정해진 시간표로 체험을 운영합니다. 시간과 자리는 밀크샵에 전화로 확인하고 예약해 주세요.',
    phone: MILKSHOP_PHONE,
    address: '세종 조치원읍 문예회관길 27',
    directions: [
      '주차: 가능',
      '버스: 세종 신도시 방면 601·991·1000번, 오송역 방면 525·53번',
      '본관: 무료 미끄럼틀(실내 놀이터)과 카페',
      '별관: 카페와 체험을 함께 하는 곳. 평일 버터 만들기도 여기서 합니다',
    ].join('\n'),
  },
})

payload.logger.info(`데이터를 넣었습니다: 체험 3개, 겨울방학 모집 회차 ${sessions.length}개 (${sessions[0].day} ~ ${sessions.at(-1)!.day}), 사이트 설정.`)
process.exit(0)
