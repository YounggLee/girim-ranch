import type { ServerProps } from 'payload'
import React from 'react'
import { MIN_GROUPS } from '../lib/booking'
import { heldSeats, slotCapacity } from '../lib/reservations'
import { addDays, formatDay, kstDay } from '../lib/time'
import type { Program, Reservation, Slot } from '../payload-types'
import { setReservationStatus } from './reservationActions'

const list = (where: string) => `/admin/collections/reservations?${where}&sort=startsAt`
const ALLERGY_PILL: Record<string, string> = { wheat: '밀 알레르기', other: '그 밖의 알레르기' }
// 01012345678 → 010-****-5678, 0440000101 → 044-****-0101
const maskPhone = (p: string) => (p.length >= 9 ? `${p.slice(0, 3)}-****-${p.slice(-4)}` : p)
const hour = (t: string) => `${Number(t.slice(0, 2)) > 12 ? Number(t.slice(0, 2)) - 12 : Number(t.slice(0, 2))}시${t.endsWith(':00') ? '' : ` ${t.slice(3)}분`}`
const shortName = (p: Program) => p.name.replace(/ 만들기$/, '')
const when = (s: Slot) => `${formatDay(s.day!).replace(/^(\d+)월 (\d+)일/, '$1/$2')} ${hour(s.startTime)}`

type State = { text: string; tone: 'open' | 'gather' | 'full' | 'blocked' }
const stateOf = (blocked: boolean, n: number, cap: number, min: number): State =>
  blocked ? { text: '예약 막음', tone: 'blocked' } : n >= cap ? { text: '마감', tone: 'full' } : n >= min ? { text: '열림', tone: 'open' } : { text: `${min - n}명 더 필요`, tone: 'gather' }

/**
 * Above the admin dashboard (the draft at /drafts/admin.html). Staff see their work for the day; the owner sees
 * the same numbers as an overview. Every number links to the list behind it.
 */
export default async function OpsDashboard({ payload, user, searchParams }: ServerProps) {
  const role = (user as { role?: string } | undefined)?.role
  const now = new Date().toISOString()
  const today = kstDay(now)
  const tomorrow = addDays(today, 1)
  const weekEnd = addDays(today, 7)
  const future = { status: { in: ['requested', 'confirmed'] }, startsAt: { greater_than: now } }
  const [todays, allergy, blocked, pending, { docs: slots }] = await Promise.all([
    payload.count({ collection: 'reservations', where: { status: { in: ['requested', 'confirmed'] }, startsAt: { greater_than_equal: `${today}T00:00:00+09:00`, less_than: `${tomorrow}T00:00:00+09:00` } } }),
    payload.count({ collection: 'reservations', where: { ...future, allergies: { not_in: ['none'] } } }),
    payload.count({ collection: 'slots', where: { blocked: { equals: true }, day: { greater_than_equal: today } } }),
    payload.find({ collection: 'reservations', where: { status: { equals: 'requested' }, startsAt: { greater_than: now } }, sort: 'startsAt', limit: 6, depth: 2 }),
    payload.find({ collection: 'slots', where: { day: { greater_than_equal: today, less_than: weekEnd } }, sort: 'startsAt', pagination: false, depth: 1 }),
  ])
  const held = await heldSeats(payload, slots.map((s) => s.id))
  // only sessions someone booked or staff closed: an empty session is not work yet
  const rows = slots
    .map((s) => {
      const p = s.program as Program
      const cap = slotCapacity(s, p)
      const min = p.minPeople ?? MIN_GROUPS
      const n = held.get(s.id) ?? 0
      return { s, p, cap, min, n, state: stateOf(Boolean(s.blocked), n, cap, min) }
    })
    .filter((r) => r.n > 0 || r.s.blocked)
  const opening = rows.filter((r) => r.n >= r.min).length
  const msg = typeof searchParams?.msg === 'string' ? searchParams.msg : undefined

  const kpi = (label: string, value: number, href: string, alert = false) => (
    <a href={href} className={`ops-kpi${alert && value ? ' ops-kpi--alert' : ''}`}>
      <span>{label}</span>
      <b>{value}</b>
    </a>
  )

  return (
    <div className="ops">
      <header>
        <h1>오늘과 이번 주</h1>
        <p className="ops-sub">
          {formatDay(today)} · 오늘 예약 {todays.totalDocs}건 ·{' '}
          {role === 'owner'
            ? '예약은 신청 즉시 확정됩니다. 회차 관리와 단체 전화 예약은 직원이 합니다.'
            : '전화로 받은 단체 예약은 "회차 열기·닫기"에서 온라인 예약 막기를 켜 주세요.'}
        </p>
      </header>
      {msg && <p className={`ops-msg${searchParams?.failed ? ' ops-msg--failed' : ''}`}>{msg}</p>}
      <div className="ops-kpis">
        {kpi('확정 대기 신청', pending.totalDocs, list('where[status][equals]=requested'))}
        {kpi('7일 안에 열리는 회차', opening, '/admin/collections/slots')}
        {kpi('알레르기 표시된 신청', allergy.totalDocs, list(`where[allergies][not_in]=none&where[status][in]=requested,confirmed&where[startsAt][greater_than]=${now}`), true)}
        {kpi('단체 예약으로 막은 회차', blocked.totalDocs, `/admin/collections/slots?where[blocked][equals]=true&where[day][greater_than_equal]=${today}`)}
      </div>
      <div className="ops-grid">
        <section className="ops-card">
          <h2>
            이번 주 회차 <small>7일 안, 예약이 있거나 막은 회차</small>
            <a href="/admin/collections/slots">회차 열기·닫기 →</a>
          </h2>
          {rows.length ? (
            <table>
              <thead>
                <tr>
                  <th>회차</th>
                  <th>신청</th>
                  <th>상태</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map(({ s, p, cap, min, n, state }) => (
                  <tr key={s.id}>
                    <td>
                      {shortName(p)} · {when(s)}
                    </td>
                    <td className="ops-nowrap">
                      <span className="ops-meter" title={`최소 ${min}명`}>
                        <i style={{ width: `${Math.min(100, (n / (cap || 1)) * 100)}%` }} />
                        <em style={{ left: `${Math.min(100, (min / (cap || 1)) * 100)}%` }} />
                      </span>
                      {n}/{cap}명
                    </td>
                    <td>
                      <span className={`ops-pill ops-pill--${state.tone}`}>{state.text}</span>
                      {s.blocked && s.blockNote && <small className="ops-note">{s.blockNote}</small>}
                    </td>
                    <td className="ops-nowrap">
                      <a className={`ops-btn${state.tone === 'open' || state.tone === 'full' ? ' ops-btn--pri' : ''}`} href={list(`where[slot][equals]=${s.id}`)}>
                        명단
                      </a>
                      <a className="ops-btn" href={`/admin/collections/slots/${s.id}`}>
                        회차
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="ops-empty">7일 안에 예약이 들어온 회차가 없습니다.</p>
          )}
        </section>
        <section className="ops-card">
          <h2>
            확정 대기 신청 <a href={list('where[status][equals]=requested')}>전체 →</a>
          </h2>
          {pending.docs.length ? (
            <ul className="ops-list">
              {pending.docs.map((r: Reservation) => {
                const s = r.slot as Slot
                const p = s.program as Program
                const pills = (r.allergies ?? []).filter((a) => ALLERGY_PILL[a])
                return (
                  <li key={r.id}>
                    <div>
                      <a href={`/admin/collections/reservations/${r.id}`}>
                        <b>
                          {r.name} · {r.headcount}명
                        </b>
                      </a>
                      {pills.map((a) => (
                        <span key={a} className="ops-pill ops-pill--alert">
                          {ALLERGY_PILL[a]}
                        </span>
                      ))}
                      <small>
                        {shortName(p)} {when(s)} · {maskPhone(r.phone)} · {r.childAges}
                        {r.allergyNote ? ` · ${r.allergyNote}` : ''}
                      </small>
                    </div>
                    <form action={setReservationStatus}>
                      <input type="hidden" name="id" value={r.id} />
                      <button className="ops-btn ops-btn--pri" name="status" value="confirmed">
                        확정
                      </button>
                      <button className="ops-btn" name="status" value="rejected">
                        거절
                      </button>
                    </form>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="ops-empty">확정을 기다리는 신청이 없습니다. 온라인 예약은 신청 즉시 확정되고, 여기에는 직원이 &apos;신청&apos;으로 넣은 예약이 보입니다.</p>
          )}
        </section>
      </div>
    </div>
  )
}
