import React from 'react'
import { getSettings, won } from '@/lib/site'
import { mapLink, paragraphs, payloadClient, photoOf, telLink, visiblePrograms } from '@/lib/public'
import type { Program } from '@/payload-types'
import { Arrow, Header } from './_components/site'
import { KakaoMap } from './_components/KakaoMap'

export const dynamic = 'force-dynamic'

/* type: place · trade: ranch experiences (목장 체험)
   deal: hero place (printed), nav nav-split, footer footer-columns, close close-word (type moment: name),
   rhythm space, buttons block, mark leaf, offer pair, place trio (built as a row of three squares: the offset trio broke row-lines), rooms not used
   palette moss-sand (start.mjs), type zilla + Hangul faces; moment word-highlight (#about) */

const IMG = '/assets/img'

function ProgramRows({ programs, reserve }: { programs: Program[]; reserve: boolean }) {
  return (
    <ul className="rows">
      {programs.map((p) => (
        <li key={p.id}>
          <span className="rows__name">{p.name}</span>
          <span className="rows__value">
            {won(p.price)}
            <br />
            <span className="t-small muted">현장 결제</span>
          </span>
          <p>{p.description}</p>
          <p className="rows__meta">
            {p.durationMinutes}분{reserve && p.capacity ? ` · 회차당 ${p.capacity}명까지` : ''}
          </p>
          {reserve ? (
            <p>
              <a className="link" href={`/reserve/${p.id}`}>
                {p.name} 시간 고르기
              </a>
            </p>
          ) : (
            <p className="rows__meta">예약 없이 목장에서 키트를 사서 합니다.</p>
          )}
        </li>
      ))}
    </ul>
  )
}

export default async function HomePage() {
  const payload = await payloadClient()
  const [settings, programs] = await Promise.all([getSettings(payload), visiblePrograms()])
  const instructor = programs.filter((p) => p.kind === 'instructor')
  const self = programs.filter((p) => p.kind === 'self')
  const minPrice = programs.length ? Math.min(...programs.map((p) => p.price)) : null
  const kakaoKey = process.env.NEXT_PUBLIC_KAKAO_MAP_KEY
  const notice = settings.noticeVisible && settings.noticeText ? settings.noticeText : null
  const lead = instructor[0] ? photoOf(instructor[0]) : null
  const selfPhoto = self[0] ? photoOf(self[0]) : null

  const visitPhoto = (
    <figure className="pl-photo span-6 start-7" style={{ ['--pl-r' as string]: 1.333 }}>
      <img src={`${IMG}/photo-f164359757-1200.jpg`} width={1200} height={800} alt="울타리 문 너머로 소가 풀을 뜯는 언덕 목초지" decoding="async" data-source="stand-in" data-subject="pasture" />
    </figure>
  )

  return (
    <>
      <Header
        home
        cards={programs.map((p) => ({
          href: p.kind === 'instructor' ? `/reserve/${p.id}` : '#programs',
          img: photoOf(p)?.url,
          alt: photoOf(p)?.alt ?? '',
          title: p.name,
          line: `${won(p.price)} · ${p.kind === 'instructor' ? '예약' : '현장 구매'}`,
        }))}
      />
      <main id="top">
        <section className="hero hero--place" data-enter aria-labelledby="hero-h">
          <img
            className="hero__bg"
            data-phone-fill=""
            src={`${IMG}/photo-f11124553-1280.jpg`}
            srcSet={`${IMG}/photo-f11124553-500.jpg 500w, ${IMG}/photo-f11124553-960.jpg 960w, ${IMG}/photo-f11124553-1280.jpg 1280w`}
            sizes="(max-width: 639px) 167vw, 100vw"
            width={1280}
            height={962}
            alt="숲 앞 초지에서 양 떼가 풀을 뜯는 모습"
            fetchPriority="high"
            decoding="async"
            data-source="stand-in"
            data-subject="pasture"
            style={{ ['--ly-pos' as string]: '50% 60%' }}
          />
          <div className="wrap">
            <div className="hero-text">
              <div className="hero__text">
                {notice && <p className="hero-notice">{notice}</p>}
                <h1 id="hero-h">기림목장 체험 예약</h1>
                <p className="hero__lead">
                  강사 체험은 미리 신청하고, 셀프 체험은 목장에서 바로 합니다.
                  {minPrice != null && ` 1인 ${won(minPrice)}부터, 현장 결제.`}
                </p>
                <div className="btn-row">
                  <a className="btn btn--primary" href="#programs">
                    체험 예약하기
                    <Arrow />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section" id="visit" data-place="visit" aria-labelledby="visit-h">
          <div className="wrap">
            <div className="section-head">
              <h2 id="visit-h">오시는 길</h2>
            </div>
            <div className="grid grid--top">
              <div className="visit visit--card span-6">
                <div className="visit__cols">
                  <div className="visit__col stack-4">
                    {settings.address ? (
                      <>
                        <address className="visit__address">
                          <a href={mapLink(settings.address)}>{settings.address}</a>
                        </address>
                        <a className="btn btn--secondary" href={mapLink(settings.address)}>
                          길찾기 보기
                        </a>
                      </>
                    ) : (
                      <p>주소는 전화로 안내합니다.</p>
                    )}
                  </div>
                  <div className="visit__col stack-4">
                    {settings.phone && (
                      <p>
                        전화 <a className="link" href={telLink(settings.phone)}>{settings.phone}</a>
                      </p>
                    )}
                    <p>체험비는 당일 목장에서 냅니다. 온라인 결제는 없습니다.</p>
                  </div>
                </div>
                <ul className="visit__rows">
                  <li>
                    <span>강사 체험</span>
                    <span>예약한 시간에 강사가 옵니다</span>
                  </li>
                  <li>
                    <span>정기 프로그램</span>
                    <span>전화로 문의해 주세요</span>
                  </li>
                </ul>
              </div>
              {kakaoKey && settings.address ? (
                <div className="span-6 start-7">
                  <KakaoMap appKey={kakaoKey} address={settings.address} fallback={visitPhoto} />
                </div>
              ) : (
                visitPhoto
              )}
            </div>
          </div>
        </section>

        <section className="section" id="programs" aria-labelledby="programs-h" style={{ ['--hm' as string]: 2 }}>
          <div className="wrap">
            <div className="section-head section-head--split">
              <div>
                <h2 id="programs-h">체험 프로그램과 가격</h2>
                <p>가격은 1인 기준이고, 체험 당일 목장에서 냅니다.</p>
              </div>
            </div>
            <div className="grid grid--top">
              <div className="span-6 stack-7">
                <div>
                  <p className="t-label group-label">강사 체험 · 예약</p>
                  {instructor.length ? <ProgramRows programs={instructor} reserve /> : <p>지금은 예약을 받는 체험이 없습니다.</p>}
                </div>
                <div>
                  <p className="t-label group-label">셀프 체험 · 현장 구매</p>
                  {self.length ? <ProgramRows programs={self} reserve={false} /> : <p>지금은 셀프 체험이 없습니다.</p>}
                </div>
              </div>
              {[lead, selfPhoto].map(
                (ph, i) =>
                  ph?.url && (
                    <figure key={i} className="pl-photo span-3">
                      <img src={ph.url} width={ph.width ?? 1200} height={ph.height ?? 900} alt={ph.alt} loading="lazy" decoding="async" data-source="stand-in" data-subject="experience" />
                    </figure>
                  ),
              )}
            </div>
          </div>
        </section>

        <section className="section statement" id="about" data-moment="word-highlight" aria-label="예약 방식">
          <div className="wrap">
            <p className="t-label">예약 방식</p>
            <p className="mo-wh__text">
              강사는 예약이 있는 시간에만 목장에 옵니다. 그래서 강사 체험은 이 홈페이지에서 시간을 골라 신청하고, 목장이 확정하면 <strong>메일로</strong> 알려 드립니다.
              셀프 체험은 예약 없이 목장에서 키트를 사서 합니다.
            </p>
          </div>
        </section>

        <section className="section" id="ranch" aria-labelledby="ranch-h" style={{ ['--hm' as string]: 2 }}>
          <div className="wrap">
            <div className="section-head section-head--split">
              <div className="intro">
                <h2 id="ranch-h">기림목장 소개</h2>
                {paragraphs(settings.intro).map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
              <a className="link" href="#programs">
                체험 프로그램 보기 <Arrow />
              </a>
            </div>
            <div className="grid row3">
              <figure className="pl-photo span-4">
                <img src={`${IMG}/photo-f190690847-1200.jpg`} width={1200} height={1600} alt="우리 안에서 염소들이 사료를 먹는 모습" loading="lazy" decoding="async" data-source="stand-in" data-subject="animals" />
              </figure>
              <figure className="pl-photo span-4">
                <img src={`${IMG}/photo-f110307880-1200.jpg`} width={1200} height={918} alt="풀밭에서 어미 염소의 젖을 먹는 새끼 염소 두 마리" loading="lazy" decoding="async" data-source="stand-in" data-subject="animals" />
              </figure>
              <figure className="pl-photo span-4">
                <img src={`${IMG}/photo-f203067665-1200.jpg`} width={1200} height={900} alt="숲 가장자리 오솔길 옆에서 풀을 뜯는 소들" loading="lazy" decoding="async" data-source="stand-in" data-subject="animals" />
              </figure>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer closing g2m" id="contact" aria-labelledby="close-h">
        <div className="wrap">
          <div className="closing__cta close--word">
            <div className="section-head--split">
              <div>
                <h2 id="close-h">강사 체험은 미리 신청해 주세요</h2>
                <p className="t-lead">신청 후 목장이 확정하면 메일로 알려 드립니다.</p>
              </div>
              <a className="btn btn--primary" href="#programs">
                체험 예약하기
                <Arrow />
              </a>
            </div>
            <p className="close__word" aria-hidden="true">
              기림목장
            </p>
          </div>
          <div className="closing__links">
            <div className="grid">
              <div className="span-4 stack-4">
                <a className="nav__logo" href="#top">
                  <span className="mark" data-mark="leaf" aria-hidden="true" />
                  기림목장
                </a>
                <p className="footer__lede">강사 체험과 셀프 체험을 하는 목장</p>
              </div>
              <div className="span-2 footer__col">
                <h3>체험</h3>
                <ul>
                  <li><a href="#programs">프로그램과 가격</a></li>
                  <li><a href="#about">예약 방식</a></li>
                </ul>
              </div>
              <div className="span-2 footer__col">
                <h3>목장</h3>
                <ul>
                  <li><a href="#ranch">소개</a></li>
                  <li><a href="#visit">오시는 길</a></li>
                </ul>
              </div>
              <div className="span-4 footer__col">
                <h3>문의</h3>
                <ul>
                  {settings.phone && <li><a href={telLink(settings.phone)}>{settings.phone}</a></li>}
                  {settings.address && <li><a href={mapLink(settings.address)}>{settings.address}</a></li>}
                </ul>
              </div>
            </div>
            <div className="footer__legal">
              <span>&copy; 2026 기림목장</span>
              <a className="credits" href="/credits.html">
                사진: Wikimedia Commons
              </a>
            </div>
          </div>
        </div>
      </footer>

      <nav className="actionbar" aria-label="빠른 메뉴">
        <a className="btn btn--primary" href="#programs">
          체험 예약하기
        </a>
      </nav>
    </>
  )
}
