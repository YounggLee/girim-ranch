import React from 'react'
import { CAFE_HOURS, MILKSHOP_PHONE } from '@/lib/booking'

/** Draft A header: the name with the cow-spot mark, four words, and the one main action. */
export function Header() {
  return (
    <header className="top">
      <div className="wrap top__bar">
        <a className="skip" href="#top">
          본문으로 건너뛰기
        </a>
        <a className="logo" href="/">
          <i aria-hidden="true" />
          기림목장 밀크샵
        </a>
        <nav aria-label="주 메뉴">
          <a href="/#cafe">카페</a>
          <a href="/#programs">체험 프로그램</a>
          <a href="/#reviews">후기</a>
          <a href="/#visit">오시는 길</a>
        </nav>
        <a className="btn" href="/reserve">
          체험 예약하기
        </a>
        <a className="top__admin" href="/admin">
          관리 화면
        </a>
      </div>
    </header>
  )
}

export function SiteFooter({ phone, address }: { phone?: string | null; address?: string | null }) {
  const p = phone || MILKSHOP_PHONE
  return (
    <footer className="foot">
      <div className="wrap foot__bar">
        <span className="logo logo--small">
          <i aria-hidden="true" />
          기림목장 밀크샵
        </span>
        <span>{address || '세종 조치원읍 문예회관길 27'} (도도리파크)</span>
        <span>
          전화 <a href={`tel:${p.replace(/[^0-9]/g, '')}`}>{p}</a>
        </span>
        <span>카페 {CAFE_HOURS.map((h) => `${h.days} ${h.time}`).join(' · ')}</span>
        <span>그림은 AI로 만든 일러스트입니다</span>
      </div>
    </footer>
  )
}

export const Arrow = () => <span aria-hidden="true"> →</span>
