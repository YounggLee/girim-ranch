'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

/** First item in the admin sidebar: the dashboard, which Payload's nav has no link for. */
export default function NavHome() {
  const active = usePathname() === '/admin'
  return (
    <>
      <b className="ops-nav-brand">기림목장 밀크샵 관리</b>
      <Link href="/admin" className="nav__link ops-nav-home">
        {active && <div className="nav__link-indicator" />}
        <span className="nav__link-label">오늘과 이번 주</span>
      </Link>
    </>
  )
}
