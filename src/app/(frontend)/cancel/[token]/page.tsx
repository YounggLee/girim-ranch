import { revalidatePath } from 'next/cache'
import React from 'react'
import { canCancel, cancelByToken, findByToken } from '@/lib/reservations'
import { payloadClient, telLink } from '@/lib/public'
import { getSettings } from '@/lib/site'
import { formatSlot } from '@/lib/time'
import type { Program, Slot } from '@/payload-types'
import { Header, SiteFooter } from '../../_components/site'

export const dynamic = 'force-dynamic'
export const metadata = { title: '예약 취소 · 기림목장', robots: { index: false } }

const STATUS: Record<string, string> = { requested: '신청', confirmed: '확정', rejected: '거절', cancelled: '취소', noShow: '노쇼' }

export default async function CancelPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const payload = await payloadClient()
  const [r, settings] = await Promise.all([findByToken(payload, token), getSettings(payload)])

  // Cancelling only on a POST, so mail scanners that open the link do not cancel it.
  async function cancel() {
    'use server'
    await cancelByToken(await payloadClient(), token)
    revalidatePath(`/cancel/${token}`)
  }

  const slot = r?.slot as (Slot & { program: Program }) | undefined
  return (
    <>
      <Header />
      <main id="top" className="page">
        <section className="wrap section" aria-labelledby="cancel-h">
          <div>
            <div className="sub-head">
              <h1 id="cancel-h">예약 취소</h1>
            </div>
            {!r || !slot ? (
              <p>예약을 찾지 못했습니다. 메일 속 링크를 다시 눌러 주시거나 전화로 문의해 주세요.</p>
            ) : (
              <div className="notice-ok">
                <p className="t-card">{slot.program.name}</p>
                <p>
                  {formatSlot(slot.day!, slot.startTime)} · {r.headcount}명 · {r.name}
                </p>
                <p>지금 상태: {STATUS[r.status]}</p>
                {canCancel(r) ? (
                  <form action={cancel}>
                    <button className="btn btn--primary" type="submit">
                      예약 취소하기
                    </button>
                  </form>
                ) : r.status === 'cancelled' ? (
                  <p role="status">예약이 취소되었습니다.</p>
                ) : (
                  <p>이 예약은 홈페이지에서 취소할 수 없습니다. 전화로 문의해 주세요.</p>
                )}
                {settings.phone && (
                  <p>
                    문의 <a className="link" href={telLink(settings.phone)}>{settings.phone}</a>
                  </p>
                )}
              </div>
            )}
          </div>
        </section>
      </main>
      <SiteFooter phone={settings.phone} address={settings.address} />
    </>
  )
}
