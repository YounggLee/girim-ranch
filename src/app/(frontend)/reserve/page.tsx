import React from 'react'
import { ALLERGIES, MAX_GROUPS, MILK_BLOCK, MIN_GROUPS, MILKSHOP_PHONE, REQUIRE_GUARDIAN, RETENTION, SESSION_TIMES } from '@/lib/booking'
import { bookingBoard } from '@/lib/reservations'
import { payloadClient, photoOf, telLink } from '@/lib/public'
import { getSettings, won } from '@/lib/site'
import { Header, SiteFooter } from '../_components/site'
import { InquiryForm } from './ApplyForm'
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
  }))
  const cells = Object.fromEntries(board.map(({ program, cells }) => [program.id, cells]))

  return (
    <>
      <Header />
      <main id="top" className="page">
        <section className="wrap section">
          <p className="kicker">체험 예약</p>
          <h1>회차별 예약 현황</h1>
          <p className="lead">
            체험을 고르고, 표에서 비어 있는 회차를 눌러 신청하세요. 회차마다 지금 몇 명이 신청했는지 보입니다. 정해진 인원이 모이면 그 회차가 열리고, 밀크샵에서 전날 저녁 문자로 알려 드려요. 결제는 현장에서 합니다.
          </p>
          {programs.length ? (
            <ReserveBoard
              programs={programs}
              cells={cells}
              times={SESSION_TIMES}
              preselect={{ program: Number(q.p) || undefined, slot: Number(q.s) || undefined }}
              form={{ allergies: ALLERGIES, milkBlock: MILK_BLOCK, maxGroups: MAX_GROUPS, requireGuardian: REQUIRE_GUARDIAN, retention: RETENTION, turnstileKey }}
            />
          ) : (
            <p>지금 예약을 받는 체험이 없습니다. 전화로 문의해 주세요: <a href={telLink(phone)}>{phone}</a></p>
          )}
        </section>

        <section className="wrap section split2">
          <div className="tile">
            <p className="tile__label">우리 모임으로 열기</p>
            <h2>{MIN_GROUPS}명 이상이면 원하는 회차로</h2>
            <p>함께 오는 인원이 {MIN_GROUPS}명 이상이면 원하는 날짜와 회차에 열어 드립니다.</p>
            <InquiryForm kind="party" times={SESSION_TIMES} minPeople={MIN_GROUPS} turnstileKey={turnstileKey} />
          </div>
          <div className="tile">
            <p className="tile__label">기관·단체 문의</p>
            <h2>유치원·어린이집·돌봄교실</h2>
            <p>단체 체험은 따로 일정을 잡습니다. 네 가지만 남겨 주시면 밀크샵에서 연락드립니다.</p>
            <InquiryForm kind="org" turnstileKey={turnstileKey} />
          </div>
        </section>
      </main>
      <SiteFooter phone={phone} address={settings.address} />
    </>
  )
}
