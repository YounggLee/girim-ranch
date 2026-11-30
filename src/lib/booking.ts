// Values the owner has not confirmed yet are marked (가정). Change them here; the page and the checks follow.
export const MIN_GROUPS = 4 // (가정) a weekday session opens once this many people have applied
export const MAX_GROUPS = 8 // (가정) the most people one staff member can run at a time
// The ranch's fixed session times (seen on site). Whether butter runs at all three is not confirmed: drop one here.
export const SESSION_TIMES = ['11:00', '13:00', '15:00']
export const PLACE = '별관'
// Who a group is: one child and one guardian. The age range is still being decided, so it lives here.
export const AUDIENCE = '아이와 보호자가 함께 신청'
export const REQUIRE_GUARDIAN = true // (가정) turn off if older children may come alone
// Only a few sessions recruit at a time, so applications gather instead of scattering over 12 a week.
export const RECRUIT = [
  { weekday: 3, time: '15:00' }, // (가정) Wednesday 3 pm
  { weekday: 5, time: '15:00' }, // (가정) Friday 3 pm
]
export const SHOW_SESSIONS = 4 // the nearest recruiting sessions the page shows
export const SESSION_MINUTES = 30
export const MILKSHOP_PHONE = '044-415-1977'
// Café opening hours (owner, 2026-11-30)
export const CAFE_HOURS = [
  { days: '화~일', time: '11:00 ~ 18:00' },
  { days: '월요일', time: '쉽니다' },
]
// Booking window: open Tuesday to Sunday, closed Mondays. Holidays go in 휴무일 in the admin.
export const SEASON = { from: '2026-12-01', to: '2027-02-28', skip: ['2027-01-01'] }
export const OPEN_WEEKDAYS = [0, 2, 3, 4, 5, 6] // Sunday=0; Monday closed

export const ALLERGIES = [
  { value: 'milk', label: '우유·유제품' },
  { value: 'wheat', label: '밀' },
  { value: 'other', label: '그 밖의 알레르기' },
  { value: 'none', label: '해당 없음' },
] as const

export const MILK_BLOCK =
  '우유 알레르기가 있는 아이는 참여할 수 없습니다. 재료를 만지거나 냄새를 맡는 것만으로도 증상이 생길 수 있습니다.'

/** How a session reads to a customer: still gathering, open, or full. */
export function sessionState(held: number, capacity: number, min = MIN_GROUPS) {
  if (held >= capacity) return { key: 'full' as const, label: '마감' }
  if (held >= min) return { key: 'open' as const, label: `열려요 · 남은 자리 ${capacity - held}명` }
  return { key: 'gathering' as const, label: `지금 ${held}명 · ${min}명 모이면 열려요` }
}

/** The recruiting sessions of the season: each RECRUIT weekday and time, as KST day and 'HH:MM'. */
export function recruitSessions() {
  return seasonDays().flatMap((day) =>
    RECRUIT.filter((r) => new Date(`${day}T00:00:00Z`).getUTCDay() === r.weekday).map((r) => ({ day, time: r.time })),
  )
}

/** Every open day in the booking window, as KST 'YYYY-MM-DD'. */
export function seasonDays() {
  const days: string[] = []
  for (let d = new Date(`${SEASON.from}T00:00:00Z`); d <= new Date(`${SEASON.to}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1)) {
    const day = d.toISOString().slice(0, 10)
    if (OPEN_WEEKDAYS.includes(d.getUTCDay()) && !SEASON.skip.includes(day)) days.push(day)
  }
  return days
}

export const RETENTION = '체험일로부터 3개월이 지나면 파기합니다' // (가정) the spec leaves the period to confirm
