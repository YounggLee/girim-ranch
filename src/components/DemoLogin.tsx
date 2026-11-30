import React from 'react'

/**
 * Hackathon demo: the login screen shows two buttons instead of the form, so judges get in with one click.
 * On only when DEMO_LOGIN=1; the passwords stay in the server's .env (DEMO_OWNER_PASSWORD, DEMO_STAFF_PASSWORD).
 */
export default function DemoLogin() {
  if (process.env.DEMO_LOGIN !== '1') return null
  const btn: React.CSSProperties = {
    width: '100%',
    padding: '14px 18px',
    borderRadius: 10,
    border: 0,
    fontSize: 16,
    fontWeight: 700,
    cursor: 'pointer',
  }
  return (
    <div style={{ display: 'grid', gap: 12, marginBottom: 24 }}>
      <style>{'.login__form{display:none}'}</style>
      <p style={{ margin: 0, opacity: 0.75 }}>해커톤 심사용 체험 화면입니다. 버튼을 누르면 바로 들어갑니다.</p>
      <form method="post" action="/api/demo-login?as=staff">
        <button type="submit" style={{ ...btn, background: 'var(--theme-elevation-1000)', color: 'var(--theme-elevation-0)' }}>
          스태프로 로그인
        </button>
      </form>
      <form method="post" action="/api/demo-login?as=owner">
        <button type="submit" style={{ ...btn, background: 'var(--theme-elevation-150)', color: 'var(--theme-elevation-1000)' }}>
          대표로 로그인
        </button>
      </form>
      <p style={{ margin: 0, fontSize: 13, opacity: 0.6 }}>스태프는 예약 확정·회차 관리를, 대표는 전체 현황과 계정 관리를 봅니다.</p>
    </div>
  )
}
