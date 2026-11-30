import React from 'react'

/** Top right of every admin screen: log out (Payload's own logout route), and a way back to the site. */
export default function LogoutButton() {
  const pill: React.CSSProperties = { padding: '6px 14px', borderRadius: 999, fontSize: 14, fontWeight: 600, textDecoration: 'none', whiteSpace: 'nowrap' }
  return (
    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
      <a href="/" style={{ ...pill, color: 'var(--theme-elevation-800)' }}>
        사이트 보기
      </a>
      <a href="/admin/logout" style={{ ...pill, background: 'var(--theme-elevation-1000)', color: 'var(--theme-elevation-0)' }}>
        로그아웃
      </a>
    </div>
  )
}
