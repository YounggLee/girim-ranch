// All dates on this site are Korean local time. KST has no daylight saving, so the offset is fixed.
export const TZ = 'Asia/Seoul'

/** 'YYYY-MM-DD' of an instant, in KST. */
export const kstDay = (d: Date | string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(d))

/** The instant of a KST calendar day and 'HH:MM'. */
export const kstInstant = (day: string, time: string) => new Date(`${day}T${time}:00+09:00`)

export const addDays = (day: string, n: number) => {
  const d = new Date(`${day}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** '12월 5일 (토)' */
export const formatDay = (day: string) =>
  new Intl.DateTimeFormat('ko-KR', { timeZone: 'UTC', month: 'long', day: 'numeric', weekday: 'short' }).format(
    new Date(`${day}T00:00:00Z`),
  )

export const formatSlot = (day: string, time: string) => `${formatDay(day)} ${time}`

export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/
