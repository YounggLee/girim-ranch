import React from 'react'
import { ALLERGIES, AUDIENCE, MAX_GROUPS, MILK_BLOCK, MILKSHOP_PHONE, MIN_GROUPS, PLACE, REQUIRE_GUARDIAN, RETENTION, SESSION_MINUTES, SESSION_TIMES, SHOW_SESSIONS, sessionState } from '@/lib/booking'
import { openSlots } from '@/lib/reservations'
import { REVIEWS } from '@/lib/reviews'
import { lines, mapLink, paragraphs, payloadClient, photoOf, telLink, visiblePrograms } from '@/lib/public'
import { getSettings, won } from '@/lib/site'
import { formatDay } from '@/lib/time'
import { Arrow, Header } from './_components/site'
import { ApplyForm, InquiryForm } from './reserve/ApplyForm'

export const dynamic = 'force-dynamic'

/* type: place · 기림목장 밀크샵 (도도리파크) 체험 안내와 겨울방학 평일 버터 만들기 신청
   palette moss-sand, type zilla + Hangul faces, buttons block, mark leaf (deal kept from the first build) */

const IMG = '/assets/img'

export default async function HomePage({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const preselect = Number((await searchParams).s) || undefined
  const payload = await payloadClient()
  const [settings, programs] = await Promise.all([getSettings(payload), visiblePrograms()])
  const butter = programs.find((p) => p.kind === 'booking')
  // The nearest few recruiting sessions only, plus a shared one further out, so applications gather.
  const open = butter ? await openSlots(payload, butter.id) : []
  const shown = open.filter((o, i) => i < SHOW_SESSIONS || o.slot.id === preselect)
  const slots = shown.map(({ slot, held, capacity }) => {
    const st = sessionState(held, capacity)
    return { id: slot.id, day: slot.day!, dayLabel: formatDay(slot.day!), time: slot.startTime, state: st.key, label: st.label, held, capacity }
  })
  const phone = settings.phone || MILKSHOP_PHONE
  const notice = settings.noticeVisible && settings.noticeText ? settings.noticeText : null
  const butterPhoto = butter ? photoOf(butter) : null
  const turnstileKey = process.env.TURNSTILE_SITE_KEY
  const times = SESSION_TIMES.map((t) => `${Number(t.slice(0, 2)) > 12 ? Number(t.slice(0, 2)) - 12 : Number(t.slice(0, 2))}시`).join('·')

  return (
    <>
      <Header home />
      <main id="top">
        <section className="hero hero--place" data-enter aria-labelledby="hero-h">
          <img
            className="hero__bg"
            data-phone-fill=""
            src={`${IMG}/photo-f203067665-1200.jpg`}
            width={1200}
            height={900}
            alt="숲 가장자리 풀밭에서 풀을 뜯는 소들"
            fetchPriority="high"
            decoding="async"
            data-source="stand-in"
            data-subject="pasture"
            style={{ ['--ly-pos' as string]: '50% 55%' }}
          />
          <div className="wrap">
            <div className="hero-text">
              <div className="hero__text">
                {notice && <p className="hero-notice">{notice}</p>}
                <h1 id="hero-h">기림목장 밀크샵 체험 안내</h1>
                <p className="hero__lead">
                  버터·아이스크림·화덕피자 체험의 가격과 예약 방법입니다. 겨울방학 평일 버터 만들기는 {MIN_GROUPS}명이 모이면 열립니다.
                </p>
                <div className="btn-row">
                  <a className="btn btn--primary" href="#apply">
                    평일 버터 신청하기
                    <Arrow />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section" id="programs" aria-labelledby="programs-h">
          <div className="wrap">
            <div className="section-head">
              <h2 id="programs-h">체험과 가격</h2>
              <p>가격은 표시된 단위 기준이고, 체험 당일 현장에서 냅니다.</p>
            </div>
            <div className="grid grid--top">
              <ul className="rows span-6 price-board">
                {programs.map((p) => (
                  <li key={p.id}>
                    <span className="rows__name">{p.name}</span>
                    <span className="rows__value price">
                      <span className="price__unit">{p.priceUnit}</span> {won(p.price)}
                    </span>
                    {(p.note || p.durationMinutes) && (
                      <p>
                        {[p.durationMinutes ? `${p.durationMinutes}분` : null, p.note].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
              <div className="span-6 stack-4 when">
                <div className="panel-note">
                  <p className="t-label">주말</p>
                  {paragraphs(settings.weekendInfo).map((t, i) => (
                    <p key={i}>{t}</p>
                  ))}
                  <p>
                    밀크샵 전화 예약 <a className="link" href={telLink(phone)}>{phone}</a>
                  </p>
                </div>
                <div className="panel-note">
                  <p className="t-label">평일 (겨울방학)</p>
                  <p>평일에는 신청이 모인 회차만 버터 만들기를 엽니다. 아래에서 모집 중인 회차를 골라 신청해 주세요.</p>
                  <p>
                    <a className="link" href="#apply">
                      평일 신청으로 가기 <Arrow />
                    </a>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section" id="reviews" aria-labelledby="reviews-h">
          <div className="wrap">
            <div className="section-head">
              <h2 id="reviews-h">다녀온 분들의 이야기</h2>
              <p>밀크샵과 도도리파크를 다녀온 분들이 네이버 블로그에 남긴 글입니다. 가격과 시간은 위 표가 기준입니다.</p>
            </div>
            <ul className="reviews">
              {REVIEWS.map((r) => (
                <li key={r.url}>
                  <a className="review" href={r.url} target="_blank" rel="noopener noreferrer">
                    <span className="review__title">{r.title}</span>
                    {r.quote && <q className="review__quote">{r.quote}</q>}
                    <span className="link">블로그에서 보기</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="section" id="apply" aria-labelledby="apply-h">
          <div className="wrap">
            <div className="section-head">
              <h2 id="apply-h">모이면 열리는 평일 버터 만들기</h2>
              <p>
                겨울방학 동안 모집 중인 회차에 신청이 {MIN_GROUPS}명 모이면 열고, {MAX_GROUPS}명이 차면 마감합니다. {PLACE}에서 직원이 {SESSION_MINUTES}분 동안 진행하고, {AUDIENCE}합니다.{' '}
                {butter ? `${butter.priceUnit} ${won(butter.price)}, ` : ''}현장 결제.
              </p>
            </div>
            <div className="reserve-grid">
              <div>
                {slots.length ? (
                  <ApplyForm
                    slots={slots}
                    preselect={preselect}
                    allergies={ALLERGIES}
                    milkBlock={MILK_BLOCK}
                    minPeople={MIN_GROUPS}
                    maxGroups={MAX_GROUPS}
                    requireGuardian={REQUIRE_GUARDIAN}
                    retention={RETENTION}
                    turnstileKey={turnstileKey}
                  />
                ) : (
                  <p>지금 신청할 수 있는 날짜가 없습니다. 밀크샵에 전화로 문의해 주세요.</p>
                )}
              </div>
              <aside className="stack-4" aria-label="신청 안내">
                {butterPhoto?.url && (
                  <figure className="pl-photo">
                    <img src={butterPhoto.url} width={butterPhoto.width ?? 1200} height={butterPhoto.height ?? 900} alt={butterPhoto.alt} loading="lazy" decoding="async" />
                  </figure>
                )}
                <div className="panel-note">
                  <p className="t-label">알레르기</p>
                  <p>{MILK_BLOCK}</p>
                </div>
                <div className="panel-note">
                  <p className="t-label">신청 뒤</p>
                  <p>체험 전날 저녁, 그 회차가 열리는지 문자로 알려 드립니다. 인원이 모이지 않으면 다음 모집 회차로 옮겨 드릴지 여쭤봅니다.</p>
                </div>
              </aside>
            </div>
            <div className="party">
              <h3 className="t-card">우리 모임으로 열기</h3>
              <p>
                {MIN_GROUPS}명 이상이 함께 오면 원하는 날짜와 회차({times})에 열어 드립니다. 아래를 남겨 주시면 열 수 있는지 문자로 알려 드립니다.
              </p>
              <InquiryForm kind="party" times={SESSION_TIMES} minPeople={MIN_GROUPS} turnstileKey={turnstileKey} />
            </div>
          </div>
        </section>

        <section className="section" id="visit" data-place="visit" aria-labelledby="visit-h">
          <div className="wrap">
            <div className="section-head">
              <h2 id="visit-h">오는 길</h2>
            </div>
            <div className="grid grid--top">
              <div className="visit visit--card span-6">
                <div className="visit__cols">
                  <div className="visit__col stack-4">
                    {settings.address && (
                      <address className="visit__address">
                        <a href={mapLink(settings.address)}>{settings.address}</a>
                      </address>
                    )}
                    <p>
                      전화 <a className="link" href={telLink(phone)}>{phone}</a>
                    </p>
                  </div>
                </div>
                <ul className="visit__rows directions">
                  {lines(settings.directions).map((l, i) => {
                    const [k, ...rest] = l.split(':')
                    return rest.length ? (
                      <li key={i}>
                        <span>{k.trim()}</span>
                        <span>{rest.join(':').trim()}</span>
                      </li>
                    ) : (
                      <li key={i}>
                        <span>{l}</span>
                      </li>
                    )
                  })}
                </ul>
                {settings.address && (
                  <p>
                    <a className="btn btn--secondary" href={mapLink(settings.address)}>
                      지도에서 길찾기
                    </a>
                  </p>
                )}
              </div>
              <figure className="pl-photo span-6 start-7" style={{ ['--pl-r' as string]: 1.333 }}>
                <img src={`${IMG}/photo-f164359757-1200.jpg`} width={1200} height={800} alt="울타리 문 너머로 소가 풀을 뜯는 언덕 목초지" decoding="async" data-source="stand-in" data-subject="pasture" />
              </figure>
            </div>
          </div>
        </section>

        <section className="section" id="group" aria-labelledby="group-h">
          <div className="wrap">
            <div className="section-head">
              <h2 id="group-h">기관·단체 문의</h2>
              <p>유치원, 어린이집, 돌봄교실 같은 단체 체험은 따로 일정을 잡습니다. 네 가지만 남겨 주시면 밀크샵에서 연락드립니다.</p>
            </div>
            <div className="reserve-grid">
              <InquiryForm kind="org" turnstileKey={turnstileKey} />
            </div>
          </div>
        </section>
      </main>

      <footer className="sub-footer">
        <div className="wrap">
          <span>&copy; 2026 기림목장 밀크샵</span>
          <span>
            전화 <a href={telLink(phone)}>{phone}</a>
          </span>
          <a className="credits" href="/credits.html">
            사진: Wikimedia Commons
          </a>
        </div>
      </footer>

      <nav className="actionbar" aria-label="빠른 메뉴">
        <a className="btn btn--primary" href="#apply">
          평일 버터 신청하기
        </a>
      </nav>
    </>
  )
}
