import React from 'react'
import { CAFE_HOURS, MILKSHOP_PHONE, SESSION_TIMES } from '@/lib/booking'
import { lines, mapLink, payloadClient, photoOf, telLink, visiblePrograms } from '@/lib/public'
import { REVIEWS } from '@/lib/reviews'
import { getSettings, won } from '@/lib/site'
import { Header, SiteFooter } from './_components/site'

export const dynamic = 'force-dynamic'

/* Draft A (홀스타인): milk white, black cow spots, soft pink. 기림목장 밀크샵 is a dairy café in 도도리파크 that runs
   booked experiences, so the café and the experiences share the first screens and every path leads to /reserve. */

const hours = SESSION_TIMES.map((t) => `${Number(t.slice(0, 2)) > 12 ? Number(t.slice(0, 2)) - 12 : Number(t.slice(0, 2))}시`).join(' · ')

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
              목장 우유 카페,
              <br />
              기림목장 밀크샵
            </h1>
            <p className="lead">목장 우유와 아이스크림을 파는 카페입니다. 카페에서 버터·아이스크림·화덕피자 만들기 체험도 예약을 받아 운영해요.</p>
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
            <h2>목장 우유로 만든 메뉴</h2>
            <ul className="menu">
              <li>
                <b>우유 아이스크림</b>
                <span>매장에서</span>
              </li>
              <li>
                <b>목장 우유·요거트</b>
                <span>병 우유, 유제품 판매</span>
              </li>
              <li>
                <b>계절 빙수</b>
                <span>철마다 바뀌어요</span>
              </li>
              <li>
                <b>젖소 굿즈</b>
                <span>보냉백, 인형, 머그</span>
              </li>
            </ul>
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
                    <small>{p.priceUnit}</small> {won(p.price)}
                  </span>
                </li>
              ))}
            </ul>
            <p className="note">{settings.weekendInfo || `회차 ${hours}, 별관에서 직원이 진행해요.`} 결제는 현장에서.</p>
            <a className="btn" href="/reserve">
              예약 현황 보기
            </a>
          </article>
        </section>

        <section className="wrap section" id="programs">
          <h2>체험 프로그램</h2>
          <p className="lead">가격은 표시한 단위 기준입니다. 회차를 골라 예약하고, 정해진 인원이 모이면 열려요.</p>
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
                    {(p.durationMinutes || p.note) && <span className="program__note">{[p.durationMinutes ? `${p.durationMinutes}분` : null, p.note].filter(Boolean).join(' · ')}</span>}
                    <span className="link">회차 보기 →</span>
                  </span>
                </a>
              )
            })}
          </div>
          <div className="warn">우유 알레르기가 있는 아이는 참여할 수 없습니다. 재료를 만지거나 냄새를 맡는 것만으로도 증상이 생길 수 있습니다.</div>
        </section>

        <section className="wrap section" id="book">
          <h2>예약은 이렇게</h2>
          <ol className="steps">
            <li>
              <em>1</em>
              <b>체험 고르기</b>
              <span>버터·아이스크림·피자</span>
            </li>
            <li>
              <em>2</em>
              <b>표에서 회차 고르기</b>
              <span>{hours}, 회차마다 신청 인원이 보여요</span>
            </li>
            <li>
              <em>3</em>
              <b>인원과 연락처</b>
              <span>알레르기도 함께 확인해요</span>
            </li>
            <li>
              <em>4</em>
              <b>문자로 확정</b>
              <span>인원이 모이면 전날 저녁 밀크샵에서 연락드려요</span>
            </li>
          </ol>
          <a className="btn" href="/reserve">
            예약 현황 보기
          </a>
        </section>

        <section className="wrap section" id="reviews">
          <h2>다녀온 분들의 이야기</h2>
          <p className="lead">밀크샵과 도도리파크를 다녀온 분들이 네이버 블로그에 남긴 글입니다. 가격과 시간은 이 페이지가 기준입니다.</p>
          <ul className="reviews">
            {REVIEWS.map((r) => (
              <li key={r.url}>
                <a className="review" href={r.url} target="_blank" rel="noopener noreferrer">
                  <span className="review__title">{r.title}</span>
                  {r.quote && <q className="review__quote">{r.quote}</q>}
                  <span className="link">블로그에서 보기 →</span>
                </a>
              </li>
            ))}
          </ul>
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
