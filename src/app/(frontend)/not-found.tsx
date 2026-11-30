import React from 'react'
import { Header } from './_components/site'

export default function NotFound() {
  return (
    <>
      <Header home={false} />
      <main id="top" className="sub">
        <section className="section">
          <div className="wrap sub-head">
            <h1>페이지를 찾지 못했습니다</h1>
            <p>
              <a className="link" href="/">
                홈으로 가기
              </a>
            </p>
          </div>
        </section>
      </main>
    </>
  )
}
