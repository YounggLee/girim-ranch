import React from 'react'
import { Header, SiteFooter } from './_components/site'

export default function NotFound() {
  return (
    <>
      <Header />
      <main id="top" className="page">
        <section className="wrap section">
          <div className="sub-head">
            <h1>페이지를 찾지 못했습니다</h1>
            <p>
              <a className="link" href="/">
                홈으로 가기
              </a>
            </p>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  )
}
