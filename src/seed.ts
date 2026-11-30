/**
 * Data for a fresh database: `pnpm seed`.
 * Prices are the owner's (meeting 2026-11-30). Session times and group limits come from src/lib/booking.ts.
 * Refuses to run when programs already exist, so it never mixes into real data.
 */
import { getPayload } from 'payload'
import config from './payload.config'
import { MAX_GROUPS, MILKSHOP_PHONE, MIN_GROUPS, SESSION_MINUTES, seasonDays } from './lib/booking'

// Noon KST of a day, the way the admin date picker stores a day.
const noon = (day: string) => `${day}T03:00:00.000Z`

const payload = await getPayload({ config })

const { totalDocs } = await payload.count({ collection: 'programs' })
if (totalDocs > 0) {
  payload.logger.warn('체험이 이미 있어서 시드를 건너뜁니다. 빈 DB에서만 실행합니다.')
  process.exit(0)
}

const programs = [
  { name: '버터 만들기', price: 15000, priceUnit: '1인', durationMinutes: SESSION_MINUTES, note: '직접 흔들어서 만드는 버터', illustration: '/assets/img/ill-butter.jpg', sortOrder: 1, sessionTimes: ['11:00'] },
  { name: '아이스크림 만들기', price: 10000, priceUnit: '1인', note: '목장 우유로 만드는 아이스크림', illustration: '/assets/img/ill-icecream.jpg', sortOrder: 3, sessionTimes: ['15:00'] },
  { name: '화덕피자 만들기', price: 25000, priceUnit: '피자 1판', note: '한 판을 가족이 함께 만들어 나눠 먹어요', illustration: '/assets/img/ill-pizza.jpg', sortOrder: 2, sessionTimes: ['13:00'] },
]
const days = seasonDays()
for (const p of programs) {
  const doc = await payload.create({ collection: 'programs', data: { ...p, sessionTimes: p.sessionTimes as never, kind: 'booking', capacity: MAX_GROUPS, minPeople: MIN_GROUPS, visible: true } })
  for (const day of days)
    for (const startTime of p.sessionTimes) await payload.create({ collection: 'slots', data: { program: doc.id, date: noon(day), startTime } })
}

await payload.updateGlobal({
  slug: 'siteSettings',
  data: {
    noticeVisible: false,
    weekendInfo: '체험은 화~일 별관에서 직원이 진행합니다. 월요일은 휴무입니다.',
    phone: MILKSHOP_PHONE,
    address: '세종 조치원읍 문예회관길 27',
    directions: [
      '주차: 가능',
      '버스: 세종 신도시 방면 601·991·1000번, 오송역 방면 525·53번',
      '본관: 무료 미끄럼틀(실내 놀이터)과 카페',
      '별관: 카페와 체험을 함께 하는 곳. 체험은 여기서 합니다',
    ].join('\n'),
  },
})

payload.logger.info(`데이터를 넣었습니다: 체험 3개 × ${days.length}일 (체험마다 하루 1회차) (${days[0]} ~ ${days.at(-1)}), 사이트 설정.`)
process.exit(0)
