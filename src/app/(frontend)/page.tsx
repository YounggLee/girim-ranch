import React from 'react'
import { CAFE_HOURS, MILKSHOP_PHONE } from '@/lib/booking'
import { MILK } from '@/lib/milk'
import { lines, mapLink, payloadClient, photoOf, telLink, visiblePrograms } from '@/lib/public'
import { REVIEWS } from '@/lib/reviews'
import { getSettings, won } from '@/lib/site'
import { Header, SiteFooter } from './_components/site'

export const dynamic = 'force-dynamic'

/* Draft A (홀스타인): milk white, black cow spots, soft pink. 기림목장 밀크샵 is a dairy café in 도도리파크 that runs
   booked experiences, so the café and the experiences share the first screens and every path leads to /reserve. */

const hour = (t: string) => `${Number(t.slice(0, 2)) > 12 ? Number(t.slice(0, 2)) - 12 : Number(t.slice(0, 2))}시${t.endsWith(':30') ? ' 반' : ''}`
const when = (times?: string[] | null) => (times?.length ? `화~일 ${[...times].sort().map(hour).join(' · ')}` : null)
const MORE_REVIEWS = 'https://search.naver.com/search.naver?ssc=tab.blog.all&query=' + encodeURIComponent('기림목장 밀크샵 체험')

export default async function HomePage() {
  const payload = await payloadClient()
  const [settings, programs] = await Promise.all([getSettings(payload), visiblePrograms()])
  const phone = settings.phone || MILKSHOP_PHONE
  const notice = settings.noticeVisible && settings.noticeText ? settings.noticeText : null

  return (
    <>
      <Header />
      <main id="top">
        <section className="wrap hero">
          <div className="hero__text">
            {notice && <p className="notice">{notice}</p>}
            <p className="kicker">세종 조치원 · 도도리파크</p>
            <h1>
              최고 등급 목장 우유,
              <br />
              기림목장 밀크샵
            </h1>
            <p className="lead">세균수 1A등급·체세포수 1등급. 기림목장에서 짠 최고 등급 원유로 아이스크림과 라떼를 만드는 카페입니다. 버터·아이스크림·화덕피자 만들기 체험도 예약받아요.</p>
            <dl className="hours">
              {CAFE_HOURS.map((h) => (
                <div key={h.days}>
                  <dt>{h.days}</dt>
                  <dd>{h.time}</dd>
                </div>
              ))}
              <div>
                <dt>전화</dt>
                <dd>
                  <a href={telLink(phone)}>{phone}</a>
                </dd>
              </div>
            </dl>
            <div className="btns">
              <a className="btn" href="/reserve">
                체험 예약하기
              </a>
              <a className="btn btn--ghost" href="#cafe">
                카페 메뉴 보기
              </a>
            </div>
          </div>
          <img className="hero__art" src="/assets/img/ill-hero.jpg" width={900} height={900} alt="우유병, 아이스크림, 버터 병, 피자 조각과 젖소 무늬를 그린 일러스트" fetchPriority="high" />
        </section>

        <section className="wrap split">
          <article className="tile" id="cafe">
            <p className="tile__label">카페</p>
            <h2>{MILK.tileTitle}</h2>
            <p>{MILK.tileText}</p>
            <a className="link" href="#milk">
              기림목장 우유 이야기 →
            </a>
            <p className="note">본관 무료 실내 놀이터 앞과 별관, 카페 두 곳에서 운영합니다.</p>
          </article>
          <article className="tile tile--on">
            <p className="tile__label">체험 프로그램 · 예약제</p>
            <h2>카페에서 만드는 체험</h2>
            <ul className="menu">
              {programs.map((p) => (
                <li key={p.id}>
                  <b>{p.name}</b>
                  <span>
                    {when(p.sessionTimes) && <small>{when(p.sessionTimes)} · </small>}
                    <small>{p.priceUnit}</small> {won(p.price)}
                  </span>
                </li>
              ))}
            </ul>
            <p className="note">{settings.weekendInfo || '체험은 화~일 별관에서 직원이 진행해요.'} 결제는 현장에서.</p>
            <a className="btn" href="/reserve">
              체험 예약하기
            </a>
          </article>
        </section>

        <section className="wrap section" id="programs">
          <h2>체험 프로그램</h2>
          <div className="programs">
            {programs.map((p) => {
              const img = photoOf(p)?.url ?? p.illustration
              return (
                <a className="program" key={p.id} href={`/reserve?p=${p.id}`}>
                  {img && <img src={img} width={960} height={720} alt="" loading="lazy" />}
                  <span className="program__body">
                    <b>{p.name}</b>
                    <span className="program__price">
                      <small>{p.priceUnit}</small> {won(p.price)}
                    </span>
                    <span className="program__note">{[when(p.sessionTimes), p.durationMinutes ? `${p.durationMinutes}분` : null, p.note].filter(Boolean).join(' · ')}</span>
                    <span className="link">예약하기 →</span>
                  </span>
                </a>
              )
            })}
          </div>
          <div className="warn">우유 알레르기가 있는 아이는 참여할 수 없습니다. 재료를 만지거나 냄새를 맡는 것만으로도 증상이 생길 수 있습니다.</div>
        </section>

        <section className="wrap section" id="milk">
          <div className="milk">
            <div>
              <p className="kicker">{MILK.kicker}</p>
              <h2>{MILK.title}</h2>
              <p className="lead">{MILK.lead}</p>
              <ul className="milk__facts">
                {MILK.facts.map((f) => (
                  <li key={f.title}>
                    <b>{f.title}</b>
                    {f.text}
                  </li>
                ))}
              </ul>
            </div>
            <img src={MILK.image} width={900} height={900} alt="" loading="lazy" />
          </div>
        </section>

        <section className="wrap section" id="reviews">
          <h2>체험 프로그램 후기</h2>
          <ul className="reviews2">
            {REVIEWS.map((r) => (
              <li key={r.url}>
                <a className="review2" href={r.url} target="_blank" rel="noopener noreferrer">
                  {r.image && <img src={r.image} width={1000} height={750} alt="" loading="lazy" />}
                  <span className="review2__body">
                    {r.program && <span className="review2__tag">{r.program}</span>}
                    <span className="review2__title">{r.title}</span>
                    {r.quote && <q className="review2__quote">{r.quote}</q>}
                    <span className="review2__by">{[r.author, r.source].filter(Boolean).join(' · ')}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
          <a className="btn btn--ghost" href={MORE_REVIEWS} target="_blank" rel="noopener noreferrer">
            후기 더보기
          </a>
        </section>

        <section className="wrap section" id="visit">
          <h2>오시는 길</h2>
          <div className="visit">
            <div>
              {settings.address && (
                <p className="visit__address">
                  <a href={mapLink(settings.address)}>{settings.address}</a>
                </p>
              )}
              <p>
                전화 <a href={telLink(phone)}>{phone}</a>
              </p>
              <p>카페 {CAFE_HOURS.map((h) => `${h.days} ${h.time}`).join(', ')}</p>
              {settings.address && (
                <a className="btn btn--ghost" href={mapLink(settings.address)}>
                  지도에서 길찾기
                </a>
              )}
            </div>
            <ul className="menu">
              {lines(settings.directions).map((l, i) => {
                const [k, ...rest] = l.split(':')
                return (
                  <li key={i}>
                    <b>{rest.length ? k.trim() : ''}</b>
                    <span>{rest.length ? rest.join(':').trim() : l}</span>
                  </li>
                )
              })}
            </ul>
          </div>
        </section>
      </main>
      <SiteFooter phone={phone} address={settings.address} />
    </>
  )
}
