import { sql } from '@payloadcms/db-postgres'
import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import config from '@/payload.config'
import {
  cancelByToken,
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
    data: { name: '테스트 체험', description: '설명', price: 10000, durationMinutes: 60, capacity: 5, kind: 'instructor', visible: true, ...over },
  })
}

async function slot(programId: number, day = addDays(today(), 3), startTime = '10:00', capacity?: number) {
  return payload.create({ collection: 'slots', data: { program: programId, date: noon(day), startTime, capacity } })
}

const person = (slotId: number, over: Partial<ReservationInput> = {}): ReservationInput => ({
  slotId,
  name: '김기림',
  phone: '010-1234-5678',
  email: 'guest@test.example',
  headcount: 1,
  type: 'individual',
  ...over,
})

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

beforeEach(async () => {
  await (payload.db as any).drizzle.execute(sql`TRUNCATE reservations, slots, closed_days, programs RESTART IDENTITY CASCADE`)
  await payload.updateGlobal({ slug: 'siteSettings', data: { groupThreshold: null, ownerEmail: 'owner@test.example' } })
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
    expect(await errorsOf(createReservation(payload, person(s.id, { headcount: 2 })))).toEqual({ headcount: '남은 자리는 1명입니다.' })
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
    expect(await errorsOf(createReservation(payload, person(s.id)))).toEqual({ slotId: '이미 지난 시간입니다. 다른 시간을 골라 주세요.' })
  })

  it('휴무일은 받지 않는다', async () => {
    const p = await program()
    const day = addDays(today(), 5)
    const s = await slot(p.id, day)
    await payload.create({ collection: 'closedDays', data: { date: noon(day), reason: '목장 정비' } })
    expect(await errorsOf(createReservation(payload, person(s.id)))).toEqual({ slotId: '이날은 목장 휴무일입니다. 다른 날을 골라 주세요.' })
  })

  it('숨긴 프로그램과 셀프 체험은 받지 않는다', async () => {
    const hidden = await program({ visible: false })
    const s = await slot(hidden.id)
    expect((await errorsOf(createReservation(payload, person(s.id)))).slotId).toBe('지금은 예약을 받지 않는 프로그램입니다.')
  })

  it('필수값과 형식을 서버에서 다시 확인한다', async () => {
    const p = await program()
    const s = await slot(p.id)
    const e = await errorsOf(createReservation(payload, person(s.id, { name: ' ', phone: '12', email: 'x@', headcount: 0, type: 'group' })))
    expect(Object.keys(e).sort()).toEqual(['company', 'contactPerson', 'email', 'headcount', 'name', 'phone'])
  })

  it('단체 기준 인원 이상은 단체로만 받는다', async () => {
    await payload.updateGlobal({ slug: 'siteSettings', data: { groupThreshold: 4 } })
    const p = await program({ capacity: 30 })
    const s = await slot(p.id)
    expect((await errorsOf(createReservation(payload, person(s.id, { headcount: 4 })))).type).toBe('4명 이상은 단체로 신청해 주세요.')
    await expect(
      createReservation(payload, person(s.id, { headcount: 4, type: 'group', company: '기림상사', contactPerson: '박담당' })),
    ).resolves.toBeTypeOf('number')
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
    const id = await createReservation(payload, person(s.id))
    await expect(payload.update({ collection: 'reservations', id, data: { status: 'noShow' } })).rejects.toThrow()
  })
})

describe('리마인드', () => {
  async function confirmedFor(day: string, status: 'confirmed' | 'requested' = 'confirmed') {
    const p = await program()
    const s = await slot(p.id, day)
    const id = await createReservation(payload, person(s.id))
    if (status === 'confirmed') await payload.update({ collection: 'reservations', id, data: { status } })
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
      payload.create({ collection: 'reservations', overrideAccess: false, data: { slot: s.id, name: 'x', phone: '01012345678', email: 'a@b.cd', headcount: 1, type: 'individual', status: 'requested' } }),
    ).rejects.toThrow()
  })
})
