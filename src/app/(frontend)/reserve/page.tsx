import React from 'react'
import { ALLERGIES, MAX_GROUPS, MILK_BLOCK, MIN_GROUPS, MILKSHOP_PHONE, REQUIRE_GUARDIAN, RETENTION } from '@/lib/booking'
import { bookingBoard } from '@/lib/reservations'
import { payloadClient, photoOf, telLink } from '@/lib/public'
import { getSettings, won } from '@/lib/site'
import { Header, SiteFooter } from '../_components/site'
import { ReserveBoard } from './ReserveBoard'

export const dynamic = 'force-dynamic'
export const metadata = { title: '체험 예약 · 기림목장 밀크샵', description: '버터·아이스크림·화덕피자 만들기 체험의 회차별 예약 현황을 보고 신청합니다.' }

export default async function ReservePage({ searchParams }: { searchParams: Promise<{ p?: string; s?: string }> }) {
  const q = await searchParams
  const payload = await payloadClient()
  const [board, settings] = await Promise.all([bookingBoard(payload), getSettings(payload)])
  const phone = settings.phone || MILKSHOP_PHONE
  const turnstileKey = process.env.TURNSTILE_SITE_KEY
  const programs = board.map(({ program: p }) => ({
    id: p.id,
    name: p.name,
    price: won(p.price),
    unit: p.priceUnit,
    minutes: p.durationMinutes,
    note: p.note,
    img: photoOf(p)?.url ?? p.illustration,
    min: p.minPeople ?? MIN_GROUPS,
    times: [...(p.sessionTimes ?? [])].sort(),
  }))
  const cells = board.flatMap((b) => b.cells)

  return (
    <>
      <Header />
      <main id="top" className="page">
        <section className="wrap section">
          <p className="kicker">체험 예약</p>
          <h1>회차별 예약 현황</h1>
          <p className="lead">
            표에서 날짜와 시간을 눌러 바로 예약하세요. 회차마다 지금 몇 명이 예약했는지 보입니다. 회차당 최대 {MAX_GROUPS}명, 최소 {MIN_GROUPS}명이고 결제는 현장에서 합니다.
          </p>
          {programs.length ? (
            <ReserveBoard
              programs={programs}
              cells={cells}
              preselect={{ program: Number(q.p) || undefined, slot: Number(q.s) || undefined }}
              form={{ allergies: ALLERGIES, milkBlock: MILK_BLOCK, maxGroups: MAX_GROUPS, requireGuardian: REQUIRE_GUARDIAN, retention: RETENTION, turnstileKey }}
            />
          ) : (
            <p>지금 예약을 받는 체험이 없습니다. 전화로 문의해 주세요: <a href={telLink(phone)}>{phone}</a></p>
          )}
        </section>

        <section className="wrap section">
          <div className="tile group-call">
            <div>
              <p className="tile__label">단체 예약</p>
              <h2>유치원·어린이집·모임 단체는 전화로 받아요</h2>
              <p>인원과 원하는 날짜를 말씀해 주시면 회차를 맞춰 드립니다. 화~일 11:00~18:00, 월요일 휴무.</p>
            </div>
            <a className="btn" href={telLink(phone)}>
              {phone} 전화하기
            </a>
          </div>
        </section>
      </main>
      <SiteFooter phone={phone} address={settings.address} />
    </>
  )
}
