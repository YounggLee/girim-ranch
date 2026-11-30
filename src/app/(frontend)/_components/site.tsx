import React from 'react'

export const Arrow = () => (
  <svg className="m-arrow" viewBox="0 0 12 12" aria-hidden="true">
    <path className="m-arrow__stem" d="M1 6h8" />
    <path className="m-arrow__head" d="M4.5 2.5 8 6l-3.5 3.5" />
  </svg>
)

const Logo = ({ href }: { href: string }) => (
  <a className="nav__logo" href={href}>
    <span className="mark" data-mark="leaf" aria-hidden="true" />
    기림목장
  </a>
)

export type NavCard = { href: string; img?: string | null; alt: string; title: string; line: string }

/** nav-split: the words left, the name in the middle, the one main action right. On the home page links are #ids. */
export function Header({ home, cards = [] }: { home: boolean; cards?: NavCard[] }) {
  const to = (id: string) => (home ? `#${id}` : `/#${id}`)
  return (
    <header className="nav nav--split">
      <div className="wrap nav__bar">
        <a className="skip-link" href="#top">
          본문으로 건너뛰기
        </a>
        <Logo href={home ? '#top' : '/'} />
        <nav className="nav__links" aria-label="주 메뉴">
          <div className="nav__item">
            <a className="nav__link" href={to('programs')}>
              체험
              {cards.length > 0 && (
                <svg className="chev" viewBox="0 0 12 12" aria-hidden="true">
                  <path d="M3 4.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </a>
            {cards.length > 0 && (
              <div className="nav__menu">
                <div className="wrap grid">
                  {cards.map((c) => (
                    <a key={c.href + c.title} className="menu-card span-4" href={c.href}>
                      {c.img && (
                        <div className="panel">
                          <img className="frame__img" src={c.img} alt={c.alt} />
                        </div>
                      )}
                      <span className="t-card">{c.title}</span>
                      <span className="t-small muted">{c.line}</span>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
          <div className="nav__item">
            <a className="nav__link" href={to('ranch')}>
              목장
            </a>
          </div>
          <div className="nav__item">
            <a className="nav__link" href={to('visit')}>
              오시는 길
            </a>
          </div>
        </nav>
        <div className="nav__actions">
          <a className="btn btn--primary" href={to('programs')}>
            체험 예약하기
          </a>
        </div>
        <button className="nav__toggle" type="button" aria-expanded="false" aria-label="메뉴">
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            <path d="M2 5h14M2 13h14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </button>
      </div>
    </header>
  )
}

export function SubFooter({ phone }: { phone?: string | null }) {
  return (
    <footer className="sub-footer">
      <div className="wrap">
        <span>&copy; 2026 기림목장</span>
        {phone && <span>문의 {phone}</span>}
        <a className="link" href="/">
          홈으로
        </a>
      </div>
    </footer>
  )
}
