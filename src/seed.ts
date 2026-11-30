/**
 * Example data for a fresh database: `pnpm seed`.
 * Every name and value is marked 예시 until the owner confirms the real programs, prices and contacts.
 * Refuses to run when programs already exist, so it never mixes into real data.
 */
import path from 'path'
import { fileURLToPath } from 'url'
import { getPayload } from 'payload'
import config from './payload.config'
import { addDays, kstDay } from './lib/time'

const dirname = path.dirname(fileURLToPath(import.meta.url))
const img = (f: string) => path.resolve(dirname, '../public/assets/img', f)
// Noon KST of a day, the way the admin date picker stores a day.
const noon = (day: string) => `${day}T03:00:00.000Z`

const payload = await getPayload({ config })

const { totalDocs } = await payload.count({ collection: 'programs' })
if (totalDocs > 0) {
  payload.logger.warn('프로그램이 이미 있어서 시드를 건너뜁니다. 빈 DB에서만 실행합니다.')
  process.exit(0)
}

const media = async (file: string, alt: string) => (await payload.create({ collection: 'media', data: { alt }, filePath: img(file) })).id

const feed = await payload.create({
  collection: 'programs',
  data: {
    name: '(예시) 양 먹이 주기 체험',
    description: '강사와 함께 목장 동물에게 먹이를 주고 돌보는 법을 배웁니다. 실제 내용과 가격은 사장님 확인 뒤 바꿉니다.',
    price: 15000,
    durationMinutes: 60,
    capacity: 10,
    kind: 'instructor',
    visible: true,
    photo: await media('photo-f94666350-1200.jpg', '손에 든 컵으로 양에게 사료를 먹이는 모습'),
  },
})

await payload.create({
  collection: 'programs',
  data: {
    name: '(예시) 셀프 먹이 키트',
    description: '목장에서 키트를 사서 안내에 따라 직접 먹이를 줍니다. 키트의 QR 코드로 안내 페이지를 엽니다.',
    price: 5000,
    durationMinutes: 30,
    kind: 'self',
    visible: true,
    photo: await media('photo-f104534017-1200.jpg', '나무 울타리 안 잔디밭에 염소들이 서 있는 모습'),
  },
})

const today = kstDay(new Date())
for (const n of [2, 3, 5, 6]) {
  for (const startTime of ['10:00', '14:00']) {
    await payload.create({ collection: 'slots', data: { program: feed.id, date: noon(addDays(today, n)), startTime } })
  }
}
await payload.create({ collection: 'closedDays', data: { date: noon(addDays(today, 4)), reason: '(예시) 목장 정비' } })

await payload.create({
  collection: 'kits',
  data: {
    name: '(예시) 셀프 먹이 키트',
    slug: 'feed-kit',
    body: '키트 안의 먹이를 한 번에 한 줌씩 손바닥을 펴서 줍니다.\n\n다 준 뒤에는 손을 씻는 곳에서 손을 씻어 주세요. 실제 안내 문구는 사장님 확인 뒤 바꿉니다.',
    videoUrl: 'https://www.youtube.com/',
    safetyRules: '울타리 안으로 들어가지 않습니다.\n먹이는 손바닥을 펴서 줍니다.\n동물 뒤쪽에 서지 않습니다.\n체험 뒤에는 꼭 손을 씻습니다.',
    photo: await media('photo-f157671117-1200.jpg', '수확이 끝난 들판에 놓인 둥근 건초 더미'),
  },
})

await payload.updateGlobal({
  slug: 'siteSettings',
  data: {
    noticeVisible: true,
    noticeText: `(예시) ${addDays(today, 4).slice(5).replace('-', '월 ')}일은 목장 정비로 쉽니다.`,
    intro: '(예시) 기림목장은 체험 예약을 전화와 기업 의뢰로 받아 왔습니다. 이제 홈페이지에서 강사 체험을 신청할 수 있습니다.\n\n소개 글은 관리 페이지의 사이트 설정에서 바꿉니다.',
    phone: '010-0000-0000',
    ownerEmail: 'owner@example.com',
    groupThreshold: 10,
  },
})

payload.logger.info('예시 데이터를 넣었습니다: 프로그램 2개, 예약 가능 시간 8개, 휴무일 1개, 키트 1개, 사이트 설정.')
process.exit(0)
