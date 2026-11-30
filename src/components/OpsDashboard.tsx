import type { ServerProps } from 'payload'
import React from 'react'
import { MIN_GROUPS } from '../lib/booking'
import { heldSeats, slotCapacity } from '../lib/reservations'
import { addDays, formatSlot, kstDay } from '../lib/time'
import type { Program } from '../payload-types'

const box: React.CSSProperties = { background: 'var(--theme-elevation-50)', borderRadius: 8, padding: '14px 16px' }
const list = (where: string) => `/admin/collections/reservations?${where}&sort=startsAt`

/**
 * Above the admin dashboard. Staff see their work for the day; the owner sees the same numbers as an overview.
 * Every number links to the list behind it.
 */
export default async function OpsDashboard({ payload, user }: ServerProps) {
  const role = (user as { role?: string } | undefined)?.role
  const now = new Date().toISOString()
  const today = kstDay(now)
  const weekEnd = addDays(today, 7)
  // only sessions still ahead: a request for a past session that never filled is not today's work
  const [pending, allergy, inquiries, { docs: slots }] = await Promise.all([
    payload.count({ collection: 'reservations', where: { status: { equals: 'requested' }, startsAt: { greater_than: now } } }),
    payload.count({
      collection: 'reservations',
      where: { status: { in: ['requested', 'confirmed'] }, allergies: { not_in: ['none'] }, startsAt: { greater_than: now } },
    }),
    payload.count({ collection: 'inquiries', where: { status: { equals: 'new' } } }),
    payload.find({ collection: 'slots', where: { day: { greater_than_equal: today, less_than: weekEnd } }, sort: 'startsAt', pagination: false, depth: 1 }),
  ])
  const held = await heldSeats(payload, slots.map((s) => s.id))
  const rows = slots
    .map((s) => {
      const p = s.program as Program
      const cap = slotCapacity(s, p)
      const min = p.minPeople ?? MIN_GROUPS
      const n = held.get(s.id) ?? 0
      return { s, p, cap, min, n, state: n >= cap ? '마감' : n >= min ? '열림' : `${min - n}명 더 필요` }
    })
    .filter((r) => r.n > 0)
  const opening = rows.filter((r) => r.n >= r.min).length

  const kpi = (label: string, value: number, href: string, alert = false) => (
    <a href={href} style={{ ...box, textDecoration: 'none', color: 'inherit', display: 'grid', gap: 4 }}>
      <span style={{ opacity: 0.7 }}>{label}</span>
      <b style={{ fontSize: 28, color: alert && value ? '#c4320a' : undefined }}>{value}</b>
    </a>
  )

  return (
    <div style={{ marginBottom: 'calc(var(--base) * 1.5)', display: 'grid', gap: 16 }}>
      <div>
        <h2 style={{ margin: 0 }}>{role === 'owner' ? '운영 현황' : '오늘 할 일'}</h2>
        <p style={{ margin: '4px 0 0', opacity: 0.75 }}>
          {role === 'owner'
            ? '신청 확인, 확정 연락, 회차 관리는 직원이 합니다. 여기서 전체 현황을 볼 수 있습니다.'
            : '확정 대기 신청을 확인하고, 내일 열리는 회차는 전날 저녁에 신청자에게 문자로 알려 주세요.'}
        </p>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
        {kpi('확정 대기 신청', pending.totalDocs, list(`where[status][equals]=requested&where[startsAt][greater_than]=${now}`))}
        {kpi('7일 안에 열리는 회차', opening, '/admin/collections/slots')}
        {kpi('알레르기 표시된 신청', allergy.totalDocs, list(`where[allergies][not_in]=none&where[status][in]=requested,confirmed&where[startsAt][greater_than]=${now}`), true)}
        {kpi('새 단체·모임 문의', inquiries.totalDocs, '/admin/collections/inquiries?where[status][equals]=new')}
      </div>
      <div style={box}>
        <b>7일 안의 회차 (신청이 있는 회차만)</b>
        {rows.length ? (
          <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 8 }}>
            <thead>
              <tr style={{ textAlign: 'left', opacity: 0.7 }}>
                <th style={{ padding: '6px 4px' }}>회차</th>
                <th>신청</th>
                <th>상태</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map(({ s, p, cap, n, state }) => (
                <tr key={s.id} style={{ borderTop: '1px solid var(--theme-elevation-150)' }}>
                  <td style={{ padding: '8px 4px' }}>
                    {p.name} · {formatSlot(s.day!, s.startTime)}
                  </td>
                  <td>
                    {n}/{cap}명
                  </td>
                  <td style={{ color: state === '열림' ? '#2f7d4f' : state === '마감' ? undefined : '#b54708', fontWeight: 600 }}>{state}</td>
                  <td>
                    <a href={list(`where[slot][equals]=${s.id}`)}>명단</a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p style={{ margin: '8px 0 0', opacity: 0.75 }}>7일 안에 신청이 들어온 회차가 없습니다.</p>
        )}
      </div>
    </div>
  )
}
