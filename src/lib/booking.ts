// Values the owner has not confirmed yet are marked (가정). Change them here; the page and the checks follow.
export const MIN_GROUPS = 4 // a session opens once this many people have applied (owner, 2026-11-30)
export const MAX_GROUPS = 20 // seats per session (owner, 2026-11-30)
// Times a program can run at, every 30 minutes inside café hours. Each program picks its own in the admin (운영 회차).
export const TIME_OPTIONS = ['11:00', '11:30', '12:00', '12:30', '13:00', '13:30', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00'] as const
// Seed: 11시 버터, 1시 피자, 3시 아이스크림 (owner, 2026-11-30)
export const REQUIRE_GUARDIAN = true // (가정) turn off if older children may come alone
export const SESSION_MINUTES = 30
export const MILKSHOP_PHONE = '044-415-1977'
// Café opening hours (owner, 2026-11-30)
export const CAFE_HOURS = [
  { days: '화~일', time: '11:00 ~ 18:00' },
  { days: '월요일', time: '휴무' },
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
