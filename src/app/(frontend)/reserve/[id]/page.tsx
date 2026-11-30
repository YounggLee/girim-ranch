import { notFound } from 'next/navigation'
import React, { cache } from 'react'
import { openSlots } from '@/lib/reservations'
import { payloadClient, photoOf, telLink } from '@/lib/public'
import { getSettings, won } from '@/lib/site'
import { formatDay } from '@/lib/time'
import { Header, SubFooter } from '../../_components/site'
import { ReserveForm } from '../ReserveForm'

export const dynamic = 'force-dynamic'

// metadata and the page share one read per request
const getProgram = cache(async (id: number) => (await payloadClient()).findByID({ collection: 'programs', id, depth: 1, disableErrors: true }))

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const program = await getProgram(Number((await params).id) || 0)
  return { title: program ? `${program.name} 예약 신청 · 기림목장` : '기림목장' }
}

export default async function ReservePage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id)
  if (!Number.isInteger(id)) notFound()
  const payload = await payloadClient()
  const program = await getProgram(id)
  if (!program || !program.visible || program.kind !== 'instructor') notFound()
  const [settings, open] = await Promise.all([getSettings(payload), openSlots(payload, id)])
  const photo = photoOf(program)
  const slots = open.map(({ slot, left }) => ({ id: slot.id, day: slot.day!, dayLabel: formatDay(slot.day!), time: slot.startTime, left }))

  return (
    <>
      <Header home={false} />
      <main id="top" className="sub">
        <section className="section" aria-labelledby="reserve-h">
          <div className="wrap">
            <div className="sub-head">
              <p className="t-label">강사 체험 예약 신청</p>
              <h1 id="reserve-h">{program.name}</h1>
              <p className="facts">
                <span>1인 {won(program.price)} · 현장 결제</span>
                <span>{program.durationMinutes}분</span>
                {program.capacity ? <span>회차당 {program.capacity}명까지</span> : null}
              </p>
              <p>{program.description}</p>
            </div>
            <div className="reserve-grid">
              <div>
                {slots.length ? (
                  <ReserveForm
                    slots={slots}
                    groupThreshold={settings.groupThreshold}
                    depositAccount={settings.depositAccount}
                    turnstileKey={process.env.TURNSTILE_SITE_KEY}
                  />
                ) : (
                  <p>지금 신청할 수 있는 시간이 없습니다. 전화로 문의해 주세요.</p>
                )}
              </div>
              <aside className="panel-note" aria-label="안내">
                {photo?.url && <img src={photo.url} width={photo.width ?? 1200} height={photo.height ?? 900} alt={photo.alt} loading="lazy" decoding="async" style={{ width: '100%', height: 'auto' }} />}
                <p>신청은 바로 확정되지 않습니다. 목장에서 확인한 뒤 확정 메일을 보내 드립니다.</p>
                <p>메일 속 링크로 언제든 신청을 취소할 수 있습니다.</p>
                <p>
                  정기 프로그램은 전화로 문의해 주세요.
                  {settings.phone && (
                    <>
                      {' '}
                      <a className="link" href={telLink(settings.phone)}>
                        {settings.phone}
                      </a>
                    </>
                  )}
                </p>
              </aside>
            </div>
          </div>
        </section>
      </main>
      <SubFooter phone={settings.phone} />
    </>
  )
}
