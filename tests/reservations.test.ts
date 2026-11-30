import { sql } from '@payloadcms/db-postgres'
import { getPayload, type Payload } from 'payload'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import config from '@/payload.config'
import {
  bookingBoard,
  cancelByToken,
  findCancelPath,
  createReservation,
  heldSeats,
  ReservationError,
  sendReminders,
  type ReservationInput,
} from '@/lib/reservations'
import { addDays, kstDay } from '@/lib/time'

let payload: Payload

const today = () => kstDay(new Date())
// Noon KST on a given day, the way the admin date picker stores a day.
const noon = (day: string) => `${day}T03:00:00.000Z`

async function program(over: Record<string, unknown> = {}) {
  return payload.create({
    collection: 'programs',
    data: { name: '테스트 체험', price: 15000, priceUnit: '1인', durationMinutes: 30, capacity: 5, kind: 'booking', visible: true, ...over },
  })
}

async function slot(programId: number, day = addDays(today(), 3), startTime = '10:00', capacity?: number) {
  return payload.create({ collection: 'slots', data: { program: programId, date: noon(day), startTime, capacity } })
}

const person = (slotId: number, over: Partial<ReservationInput> = {}): ReservationInput => ({
  slotId,
  name: '김기림',
  phone: '010-1234-5678',
  headcount: 1,
  childAges: '6살',
  allergies: ['none'],
  guardianConfirmed: true,
  privacyConsent: true,
  ...over,
})

// A booking entered by staff that is still waiting, so the confirm and reject mails can be tested.
const requested = async (slotId: number, email: string) =>
  (await payload.create({ collection: 'reservations', data: { slot: slotId, name: '김기림', phone: '01012345678', headcount: 1, childAges: '6살', allergies: ['none'], email, status: 'requested' } })).id

const errorsOf = async (p: Promise<unknown>) => {
  try {
    await p
  } catch (e) {
    if (e instanceof ReservationError) return e.errors
    throw e
  }
  throw new Error('expected a ReservationError')
}

beforeAll(async () => {
  payload = await getPayload({ config })
})

afterAll(async () => {
  await payload.db.destroy?.()
})

afterEach(() => {
  vi.restoreAllMocks()
})

beforeEach(async () => {
  await (payload.db as any).drizzle.execute(sql`TRUNCATE reservations, slots, closed_days, programs, users RESTART IDENTITY CASCADE`)
  await payload.updateGlobal({ slug: 'siteSettings', data: { ownerEmail: 'owner@test.example' } })
})

describe('정원', () => {
  it('동시에 10명이 신청해도 정원 5명까지만 받는다', async () => {
    const p = await program()
    const s = await slot(p.id)
    const results = await Promise.allSettled(Array.from({ length: 10 }, (_, i) => createReservation(payload, person(s.id, { name: `손님${i}` }))))
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(5)
    const rejected = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected')
    expect(rejected).toHaveLength(5)
    for (const r of rejected) expect(r.reason).toBeInstanceOf(ReservationError)
    expect((await heldSeats(payload, [s.id])).get(s.id)).toBe(5)
  })

  it('여러 명짜리 신청이 겹쳐도 정원을 넘지 않고, 회차 정원이 프로그램 정원보다 앞선다', async () => {
    const p = await program({ capacity: 20 })
    const s = await slot(p.id, undefined, '14:00', 4)
    const results = await Promise.allSettled([3, 3, 3].map((n) => createReservation(payload, person(s.id, { headcount: n }))))
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
    expect((await heldSeats(payload, [s.id])).get(s.id)).toBe(3)
    expect(await errorsOf(createReservation(payload, person(s.id, { headcount: 2 })))).toEqual({ headcount: '이 회차 남은 자리는 1명입니다.' })
  })

  it('거절·취소된 인원은 남은 자리로 돌아온다', async () => {
    const p = await program({ capacity: 2 })
    const s = await slot(p.id)
    const id = await createReservation(payload, person(s.id, { headcount: 2 }))
    await errorsOf(createReservation(payload, person(s.id)))
    await payload.update({ collection: 'reservations', id, data: { status: 'rejected' } })
    await expect(createReservation(payload, person(s.id))).resolves.toBeTypeOf('number')
  })
})

describe('신청 거부', () => {
  it('지난 시간은 받지 않는다', async () => {
    const p = await program()
    const s = await slot(p.id, addDays(today(), -1))
    expect(await errorsOf(createReservation(payload, person(s.id)))).toEqual({ slotId: '이미 지난 날짜입니다. 다른 날을 골라 주세요.' })
  })

  it('휴무일은 받지 않는다', async () => {
    const p = await program()
    const day = addDays(today(), 5)
    const s = await slot(p.id, day)
    await payload.create({ collection: 'closedDays', data: { date: noon(day), reason: '목장 정비' } })
    expect(await errorsOf(createReservation(payload, person(s.id)))).toEqual({ slotId: '이날은 쉬는 날입니다. 다른 날을 골라 주세요.' })
  })

  it('숨긴 프로그램과 셀프 체험은 받지 않는다', async () => {
    const hidden = await program({ visible: false })
    const s = await slot(hidden.id)
    expect((await errorsOf(createReservation(payload, person(s.id)))).slotId).toBe('지금은 신청을 받지 않는 체험입니다.')
  })

  it('필수값과 형식을 서버에서 다시 확인한다', async () => {
    const p = await program()
    const s = await slot(p.id)
    const e = await errorsOf(
      createReservation(payload, person(s.id, { name: ' ', phone: '0441234567', headcount: 0, childAges: '', allergies: [], guardianConfirmed: false, privacyConsent: false })),
    )
    expect(Object.keys(e).sort()).toEqual(['allergies', 'childAges', 'guardianConfirmed', 'headcount', 'name', 'phone', 'privacyConsent'])
  })

  it('우유·유제품 알레르기는 받지 않고, 알레르기 칸을 비우면 넘어가지 않는다', async () => {
    const p = await program()
    const s = await slot(p.id)
    expect((await errorsOf(createReservation(payload, person(s.id, { allergies: ['milk'] })))).allergies).toContain('우유 알레르기가 있는 아이는 참여할 수 없습니다')
    expect((await errorsOf(createReservation(payload, person(s.id, { allergies: ['wheat', 'milk'] })))).allergies).toContain('우유')
    expect((await errorsOf(createReservation(payload, person(s.id, { allergies: [] })))).allergies).toBeTruthy()
    expect((await errorsOf(createReservation(payload, person(s.id, { allergies: ['none', 'wheat'] })))).allergies).toBeTruthy()
    expect((await errorsOf(createReservation(payload, person(s.id, { allergies: ['other'] })))).allergyNote).toBeTruthy()
    await expect(createReservation(payload, person(s.id, { allergies: ['wheat', 'other'], allergyNote: '땅콩' }))).resolves.toBeTypeOf('number')
  })

  it('필수 동의 없이는 받지 않고, 선택 동의는 따로 저장한다', async () => {
    const p = await program()
    const s = await slot(p.id)
    expect((await errorsOf(createReservation(payload, person(s.id, { privacyConsent: false })))).privacyConsent).toBeTruthy()
    const id = await createReservation(payload, person(s.id, { marketingConsent: true }))
    const r = await payload.findByID({ collection: 'reservations', id })
    expect([r.privacyConsent, r.marketingConsent, r.guardianConfirmed]).toEqual([true, true, true])
  })
})

describe('취소 토큰', () => {
  it('추측할 수 없는 토큰으로만 취소되고, 한 번만 취소된다', async () => {
    const p = await program()
    const s = await slot(p.id)
    const id = await createReservation(payload, person(s.id))
    const r = await payload.findByID({ collection: 'reservations', id })
    expect(r.cancelToken).toMatch(/^[a-f0-9]{64}$/)

    expect(await cancelByToken(payload, String(id))).toEqual({ ok: false, reason: 'notFound' })
    expect(await cancelByToken(payload, 'f'.repeat(64))).toEqual({ ok: false, reason: 'notFound' })
    expect(await cancelByToken(payload, r.cancelToken!)).toEqual({ ok: true })
    expect((await payload.findByID({ collection: 'reservations', id })).status).toBe('cancelled')
    expect(await cancelByToken(payload, r.cancelToken!)).toMatchObject({ ok: false, reason: 'notCancellable' })
  })

  it('토큰은 예약마다 다르다', async () => {
    const p = await program()
    const s = await slot(p.id)
    const ids = [await createReservation(payload, person(s.id)), await createReservation(payload, person(s.id))]
    const tokens = await Promise.all(ids.map(async (id) => (await payload.findByID({ collection: 'reservations', id })).cancelToken))
    expect(new Set(tokens).size).toBe(2)
  })

  it('거절·노쇼된 예약은 취소할 수 없다', async () => {
    const p = await program()
    const s = await slot(p.id)
    const id = await createReservation(payload, person(s.id))
    const r = await payload.update({ collection: 'reservations', id, data: { status: 'rejected' } })
    expect(await cancelByToken(payload, r.cancelToken!)).toMatchObject({ ok: false, reason: 'notCancellable', status: 'rejected' })
  })

  it('관리 화면은 명세에 없는 상태 변경을 막는다', async () => {
    const p = await program()
    const s = await slot(p.id)
    const id = await requested(s.id, 'a@test.example')
    await expect(payload.update({ collection: 'reservations', id, data: { status: 'noShow' } })).rejects.toThrow()
  })
})

describe('리마인드', () => {
  async function confirmedFor(day: string, status: 'confirmed' | 'requested' = 'confirmed') {
    const p = await program()
    const s = await slot(p.id, day)
    if (status === 'requested') return requested(s.id, 'guest@test.example')
    const id = await createReservation(payload, person(s.id))
    await payload.update({ collection: 'reservations', id, data: { email: 'guest@test.example' } })
    return id
  }

  it('내일 확정된 예약에만, 한 번만 보낸다', async () => {
    const tomorrow = addDays(today(), 1)
    const target = await confirmedFor(tomorrow)
    await confirmedFor(tomorrow, 'requested')
    await confirmedFor(addDays(today(), 2))

    expect(await sendReminders(payload)).toEqual({ day: tomorrow, sent: 1, failed: 0 })
    expect((await payload.findByID({ collection: 'reservations', id: target })).remindedAt).toBeTruthy()
    expect(await sendReminders(payload)).toMatchObject({ sent: 0 })
  })

  it('cron이 동시에 두 번 불려도 한 번만 보낸다', async () => {
    await confirmedFor(addDays(today(), 1))
    const runs = await Promise.all([sendReminders(payload), sendReminders(payload)])
    expect(runs.reduce((n, r) => n + r.sent, 0)).toBe(1)
  })

  it('리마인드 API는 비밀 키 없이 부를 수 없다', async () => {
    const endpoint = payload.config.endpoints.find((e) => e.path === '/cron/reminders')!
    const call = (auth?: string) =>
      endpoint.handler({ payload, headers: new Headers(auth ? { authorization: auth } : {}) } as any) as Promise<Response>
    expect((await call()).status).toBe(401)
    expect((await call('Bearer wrong')).status).toBe(401)
    expect((await call('Bearer test-cron-secret')).status).toBe(200)
  })
})

describe('개인정보 접근', () => {
  it('로그인하지 않으면 예약을 읽거나 만들 수 없다', async () => {
    const p = await program()
    const s = await slot(p.id)
    await createReservation(payload, person(s.id))
    await expect(payload.find({ collection: 'reservations', overrideAccess: false })).rejects.toThrow()
    await expect(
      payload.create({ collection: 'reservations', overrideAccess: false, data: { slot: s.id, name: 'x', phone: '01012345678', headcount: 1, childAges: '6살', allergies: ['none'], status: 'requested' } }),
    ).rejects.toThrow()
  })
})

describe('메일', () => {
  const mails = () => {
    const spy = vi.spyOn(payload, 'sendEmail')
    return { spy, to: (addr: string) => spy.mock.calls.map((c) => c[0] as { to: string; subject: string; text: string }).filter((m) => m.to === addr) }
  }

  it('확정 메일에는 취소 링크가, 거절 메일에는 다른 시간 안내가 들어간다', async () => {
    const p = await program()
    const s = await slot(p.id)
    const a = await requested(s.id, 'a@test.example')
    const b = await requested(s.id, 'b@test.example')
    const m = mails()
    const confirmed = await payload.update({ collection: 'reservations', id: a, data: { status: 'confirmed' } })
    await payload.update({ collection: 'reservations', id: b, data: { status: 'rejected' } })
    expect(m.to('a@test.example')).toHaveLength(1)
    expect(m.to('a@test.example')[0].text).toContain(`/cancel/${confirmed.cancelToken}`)
    expect(m.to('b@test.example')[0].subject).toContain('열리지 않습니다')
    expect(m.to('b@test.example')[0].text).not.toContain('/cancel/')
  })

  it('목장이 취소하면 고객에게 알리고, 고객이 링크로 취소하면 다시 보내지 않는다', async () => {
    const p = await program()
    const s = await slot(p.id)
    const a = await createReservation(payload, person(s.id))
    const b = await createReservation(payload, person(s.id))
    await payload.update({ collection: 'reservations', id: a, data: { email: 'a@test.example' } })
    await payload.update({ collection: 'reservations', id: b, data: { email: 'b@test.example' } })
    const tokenB = (await payload.findByID({ collection: 'reservations', id: b })).cancelToken!
    const m = mails()
    await payload.update({ collection: 'reservations', id: a, data: { status: 'cancelled' } })
    await cancelByToken(payload, tokenB)
    expect(m.to('a@test.example')[0].subject).toContain('취소되었습니다')
    expect(m.to('b@test.example')).toHaveLength(0)
  })

  it('신청이 오면 사장님에게 알림이 가고, 이메일이 없는 신청자에게는 보내지 않는다', async () => {
    const p = await program()
    const s = await slot(p.id)
    const m = mails()
    await createReservation(payload, person(s.id, { allergies: ['wheat'] }))
    expect(m.to('owner@test.example')[0].text).toContain('알레르기: 밀')
    expect(m.spy).toHaveBeenCalledTimes(1)
  })
})

describe('리마인드 실패와 휴무일', () => {
  it('발송에 실패하면 다음 실행에서 다시 보낸다', async () => {
    const p = await program()
    const s = await slot(p.id, addDays(today(), 1))
    const id = await createReservation(payload, person(s.id))
    await payload.update({ collection: 'reservations', id, data: { status: 'confirmed', email: 'guest@test.example' } })
    vi.spyOn(payload, 'sendEmail').mockRejectedValueOnce(new Error('resend down'))
    expect(await sendReminders(payload)).toMatchObject({ sent: 0, failed: 1 })
    expect((await payload.findByID({ collection: 'reservations', id })).remindedAt).toBeFalsy()
    expect(await sendReminders(payload)).toMatchObject({ sent: 1, failed: 0 })
  })

  it('휴무일인 날에는 리마인드를 보내지 않는다', async () => {
    const p = await program()
    const day = addDays(today(), 1)
    const s = await slot(p.id, day)
    const id = await createReservation(payload, person(s.id))
    await payload.update({ collection: 'reservations', id, data: { status: 'confirmed', email: 'guest@test.example' } })
    // the admin refuses this (next test); a row written another way must still not get a reminder
    await (payload.db as any).drizzle.execute(sql`INSERT INTO closed_days (date, day, updated_at, created_at) VALUES (now(), ${day}, now(), now())`)
    expect(await sendReminders(payload)).toMatchObject({ sent: 0 })
  })
})

describe('관리 화면 보호', () => {
  it('예약이 걸린 날은 휴무일로 정할 수 없고, 예약이 걸린 시간은 옮길 수 없다', async () => {
    const p = await program()
    const day = addDays(today(), 3)
    const s = await slot(p.id, day)
    await createReservation(payload, person(s.id))
    await expect(payload.create({ collection: 'closedDays', data: { date: noon(day) } })).rejects.toThrow(/1건/)
    await expect(payload.update({ collection: 'slots', id: s.id, data: { startTime: '15:00' } })).rejects.toThrow(/옮길 수 없습니다/)
    await expect(payload.update({ collection: 'slots', id: s.id, data: { capacity: 3 } })).resolves.toBeTruthy()
  })

  it('예약 기록이 있는 시간과 시간이 있는 프로그램은 지우지 않고 막는다', async () => {
    const p = await program()
    const s = await slot(p.id)
    await createReservation(payload, person(s.id))
    await expect(payload.delete({ collection: 'slots', id: s.id })).rejects.toThrow(/정원을 0/)
    await expect(payload.delete({ collection: 'programs', id: p.id })).rejects.toThrow(/노출을 끄면/)
  })

  it('정원 0은 마감이고, 평일 신청을 받는 체험은 정원을 비울 수 없다', async () => {
    const p = await program()
    const s = await slot(p.id, undefined, '10:00', 0)
    expect((await errorsOf(createReservation(payload, person(s.id)))).headcount).toBe('이 회차는 마감되었습니다. 다른 회차를 골라 주세요.')
    await expect(program({ capacity: null })).rejects.toThrow()
    await expect(program({ capacity: null, kind: 'info' })).resolves.toBeTruthy()
  })

  it('프로그램 이름을 바꾸면 회차 이름도 바뀐다', async () => {
    const p = await program()
    const s = await slot(p.id)
    await payload.update({ collection: 'programs', id: p.id, data: { name: '송아지 먹이 주기' } })
    expect((await payload.findByID({ collection: 'slots', id: s.id })).label).toContain('송아지 먹이 주기')
  })

  it('고객 취소와 사장님 확정이 동시에 와도 취소가 확정으로 덮이지 않는다', async () => {
    const p = await program()
    const s = await slot(p.id)
    const id = await requested(s.id, 'a@test.example')
    const token = (await payload.findByID({ collection: 'reservations', id })).cancelToken!
    await Promise.allSettled([cancelByToken(payload, token), payload.update({ collection: 'reservations', id, data: { status: 'confirmed' } })])
    expect((await payload.findByID({ collection: 'reservations', id })).status).toBe('cancelled')
  })

  it('체험 일시가 예약에 복사되어 그 순서로 정렬된다', async () => {
    const p = await program()
    const late = await slot(p.id, addDays(today(), 6))
    const early = await slot(p.id, addDays(today(), 2))
    await createReservation(payload, person(late.id))
    await createReservation(payload, person(early.id))
    const { docs } = await payload.find({ collection: 'reservations', sort: 'startsAt', depth: 0 })
    expect(docs.map((d) => d.slot)).toEqual([early.id, late.id])
  })
})

describe('계정과 역할', () => {
  it('직원은 계정을 만들거나 자기 역할을 바꿀 수 없고, 대표는 직원 계정을 만든다', async () => {
    const owner = await payload.create({ collection: 'users', data: { email: 'owner@test.example', password: 'owner-pass-1234', role: 'owner' } })
    const staff = await payload.create({ collection: 'users', data: { email: 'staff@test.example', password: 'staff-pass-1234', role: 'staff' } })
    await expect(
      payload.create({ collection: 'users', overrideAccess: false, user: staff, data: { email: 'x@test.example', password: 'x-pass-12345678', role: 'staff' } }),
    ).rejects.toThrow()
    const self = await payload.update({ collection: 'users', id: staff.id, overrideAccess: false, user: staff, data: { role: 'owner' } })
    expect(self.role).toBe('staff')
    await expect(
      payload.create({ collection: 'users', overrideAccess: false, user: owner, data: { email: 'new@test.example', password: 'new-pass-1234', role: 'staff' } }),
    ).resolves.toBeTruthy()
    // staff run the day: they can read and confirm applications
    await expect(payload.find({ collection: 'reservations', overrideAccess: false, user: staff })).resolves.toBeTruthy()
  })
})

describe('관리 화면의 정원과 예약 표', () => {
  it('직원이 예약을 옮기거나 인원을 늘려도 정원을 넘길 수 없다', async () => {
    const p = await program({ capacity: 4 })
    const full = await slot(p.id, undefined, '11:00')
    const other = await slot(p.id, undefined, '13:00')
    await createReservation(payload, person(full.id, { headcount: 4 }))
    const id = await createReservation(payload, person(other.id, { headcount: 2 }))
    await expect(payload.update({ collection: 'reservations', id, data: { slot: full.id } })).rejects.toThrow(/자리가 다 찼습니다/)
    await expect(payload.update({ collection: 'reservations', id, data: { headcount: 5 } })).rejects.toThrow(/남은 자리는 4명/)
    await expect(payload.update({ collection: 'reservations', id, data: { headcount: 3 } })).resolves.toBeTruthy()
    await expect(
      payload.create({ collection: 'reservations', data: { slot: full.id, name: '전화 손님', phone: '01033334444', headcount: 1, childAges: '7살', allergies: ['none'], status: 'requested' } }),
    ).rejects.toThrow(/자리가 다 찼습니다/)
  })

  it('예약 표는 지난 회차를 빼고, 휴무일을 표시하고, 신청 인원을 센다', async () => {
    const p = await program({ capacity: 6 })
    await slot(p.id, addDays(today(), -1))
    const open = await slot(p.id, addDays(today(), 2))
    const closedDay = addDays(today(), 3)
    await slot(p.id, closedDay)
    await createReservation(payload, person(open.id, { headcount: 2 }))
    await payload.create({ collection: 'closedDays', data: { date: noon(closedDay) } })
    const [board] = await bookingBoard(payload)
    expect(board.cells.map((c) => [c.day, c.held, c.capacity, c.closed])).toEqual([
      [addDays(today(), 2), 2, 6, false],
      [closedDay, 0, 6, true],
    ])
  })

  it('온라인 신청자는 접수 화면에서 자기 취소 주소를 받는다', async () => {
    const p = await program()
    const s = await slot(p.id)
    const id = await createReservation(payload, person(s.id))
    const path = await findCancelPath(payload, id)
    expect(path).toMatch(/^\/cancel\/[a-f0-9]{64}$/)
    expect(await cancelByToken(payload, path!.split('/').pop()!)).toEqual({ ok: true })
  })

  it('온라인 예약은 바로 확정된다', async () => {
    const p = await program()
    const s = await slot(p.id)
    const id = await createReservation(payload, person(s.id))
    expect((await payload.findByID({ collection: 'reservations', id })).status).toBe('confirmed')
  })

  it('온라인 예약을 막은 회차는 표에 마감으로 보이고 신청을 받지 않는다', async () => {
    const p = await program()
    const s = await slot(p.id)
    await payload.update({ collection: 'slots', id: s.id, data: { blocked: true, blockNote: '해님유치원 단체' } })
    const [board] = await bookingBoard(payload)
    expect(board.cells[0].blocked).toBe(true)
    expect((await errorsOf(createReservation(payload, person(s.id)))).slotId).toMatch(/마감/)
  })

  it('체험의 운영 회차를 바꾸면 새 시각의 회차가 생기고, 뺀 시각은 표에서 사라진다', async () => {
    const p = await program({ sessionTimes: ['11:00'] })
    const day = addDays(today(), 3)
    const eleven = await slot(p.id, day, '11:00')
    await payload.update({ collection: 'programs', id: p.id, data: { sessionTimes: ['13:00'] } })
    const { docs } = await payload.find({ collection: 'slots', where: { program: { equals: p.id }, day: { equals: day } }, depth: 0 })
    expect(docs.map((d) => d.startTime)).toEqual(['13:00'])
    const [board] = await bookingBoard(payload)
    expect(board.cells.every((c) => c.time === '13:00')).toBe(true)
    // a time with live bookings cannot be taken away
    const thirteen = docs[0]
    await createReservation(payload, person(thirteen.id))
    await expect(payload.update({ collection: 'programs', id: p.id, data: { sessionTimes: ['15:00'] } })).rejects.toThrow(/뺄 수 없습니다/)
    expect(eleven.id).toBeTruthy()
  })
})
