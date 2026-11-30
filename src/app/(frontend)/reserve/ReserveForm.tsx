'use client'
import Script from 'next/script'
import { useActionState, useEffect, useState } from 'react'
import { reserve, type ReserveState } from './actions'

export type SlotOption = { id: number; day: string; dayLabel: string; time: string; left: number }

const Err = ({ id, msg }: { id: string; msg?: string }) => (
  <p className="field__error" id={id} hidden={!msg}>
    {msg}
  </p>
)

export function ReserveForm({
  slots,
  groupThreshold,
  depositAccount,
  turnstileKey,
}: {
  slots: SlotOption[]
  groupThreshold?: number | null
  depositAccount?: string | null
  turnstileKey?: string
}) {
  const [state, action, pending] = useActionState<ReserveState, FormData>(reserve, { ok: false, errors: {} })
  const v = state.values ?? {}
  const [type, setType] = useState(v.type || 'individual')
  const e = state.errors
  // A redeemed token is never valid again: after any failed submit the widget issues a new one.
  useEffect(() => {
    if (!state.ok && Object.keys(state.errors).length) (window as { turnstile?: { reset: () => void } }).turnstile?.reset()
  }, [state])
  const invalid = (k: keyof typeof e) => (e[k] ? { 'aria-invalid': true as const } : {})

  if (state.ok) {
    return (
      <div className="notice-ok" role="status">
        <h2>예약 신청을 받았습니다</h2>
        <p>입력하신 이메일로 접수 메일을 보냈습니다. 목장에서 확인한 뒤 확정 메일을 보내 드립니다.</p>
        <p>결제는 체험 당일 목장에서 합니다.</p>
        <p>
          <a className="link" href="/">
            홈으로 돌아가기
          </a>
        </p>
      </div>
    )
  }

  const days = [...new Set(slots.map((s) => s.day))]
  return (
    <form action={action} noValidate>
      {turnstileKey && <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer />}
      <fieldset className="field">
        <legend>체험 시간</legend>
        {days.map((day) => (
          <div className="slot-day" key={day}>
            <h3>{slots.find((s) => s.day === day)!.dayLabel}</h3>
            <ul className="slots">
              {slots
                .filter((s) => s.day === day)
                .map((s) => (
                  <li className="slot" key={s.id}>
                    <input type="radio" name="slotId" id={`slot-${s.id}`} value={s.id} disabled={s.left < 1} defaultChecked={v.slotId === String(s.id)} aria-describedby="slot-err" />
                    <label htmlFor={`slot-${s.id}`}>
                      {s.time}
                      <small>{s.left < 1 ? '마감' : `남은 자리 ${s.left}명`}</small>
                    </label>
                  </li>
                ))}
            </ul>
          </div>
        ))}
        <Err id="slot-err" msg={e.slotId} />
      </fieldset>

      <div className="form" style={{ marginTop: 'var(--s-7)' }}>
        <div className="field">
          <label htmlFor="f-headcount">인원</label>
          <input id="f-headcount" name="headcount" type="number" min={1} inputMode="numeric" defaultValue={v.headcount || '1'} required aria-describedby="f-headcount-err" {...invalid('headcount')} />
          <Err id="f-headcount-err" msg={e.headcount} />
        </div>
        <fieldset className="field">
          <legend>개인·단체</legend>
          <div className="choice">
            <label>
              <input type="radio" name="type" value="individual" checked={type === 'individual'} onChange={() => setType('individual')} /> 개인
            </label>
            <label>
              <input type="radio" name="type" value="group" checked={type === 'group'} onChange={() => setType('group')} /> 단체
            </label>
          </div>
          {groupThreshold ? <p className="muted">{groupThreshold}명 이상은 단체로 신청해 주세요.</p> : null}
          <Err id="f-type-err" msg={e.type} />
        </fieldset>
        {type === 'group' && (
          <>
            <div className="field">
              <label htmlFor="f-company">회사명(단체명)</label>
              <input id="f-company" name="company" type="text" autoComplete="organization" defaultValue={v.company} required aria-describedby="f-company-err" {...invalid('company')} />
              <Err id="f-company-err" msg={e.company} />
            </div>
            <div className="field">
              <label htmlFor="f-contact">담당자</label>
              <input id="f-contact" name="contactPerson" type="text" defaultValue={v.contactPerson} required aria-describedby="f-contact-err" {...invalid('contactPerson')} />
              <Err id="f-contact-err" msg={e.contactPerson} />
            </div>
            {depositAccount && (
              <p className="field--full panel-note">
                단체 예약금: {depositAccount}
              </p>
            )}
          </>
        )}
        <div className="field">
          <label htmlFor="f-name">이름</label>
          <input id="f-name" name="name" type="text" autoComplete="name" defaultValue={v.name} required aria-describedby="f-name-err" {...invalid('name')} />
          <Err id="f-name-err" msg={e.name} />
        </div>
        <div className="field">
          <label htmlFor="f-phone">전화</label>
          <input id="f-phone" name="phone" type="tel" autoComplete="tel" inputMode="tel" defaultValue={v.phone} required aria-describedby="f-phone-err" {...invalid('phone')} />
          <Err id="f-phone-err" msg={e.phone} />
        </div>
        <div className="field field--full">
          <label htmlFor="f-email">이메일</label>
          <input id="f-email" name="email" type="email" autoComplete="email" inputMode="email" defaultValue={v.email} required aria-describedby="f-email-err" {...invalid('email')} />
          <Err id="f-email-err" msg={e.email} />
        </div>
        <div className="field field--full">
          <label htmlFor="f-request">요청 사항</label>
          <textarea id="f-request" name="request" maxLength={1000} defaultValue={v.request} aria-describedby="f-request-err" {...invalid('request')} />
          <Err id="f-request-err" msg={e.request} />
        </div>
        {turnstileKey && <div className="cf-turnstile field--full" data-sitekey={turnstileKey} data-language="ko" />}
        <div className="btn-row">
          <button className="btn btn--primary" type="submit" disabled={pending} aria-busy={pending || undefined}>
            예약 신청하기
          </button>
        </div>
        <p className="form__status" role="status">
          {pending ? '보내는 중' : e.form ?? (Object.keys(e).length ? `고칠 칸이 ${Object.keys(e).length}개 있습니다.` : '')}
        </p>
      </div>
    </form>
  )
}
