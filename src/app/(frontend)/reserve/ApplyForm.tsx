'use client'
import Script from 'next/script'
import { useActionState, useEffect, useState } from 'react'
import { inquire, reserve, type InquiryState, type ReserveState } from './actions'

export type SlotOption = { id: number; day: string; dayLabel: string; time: string; state: 'gathering' | 'open' | 'full'; label: string; held: number; capacity: number }
type Allergy = { value: string; label: string }

const Err = ({ id, msg }: { id: string; msg?: string }) => (
  <p className="field__error" id={id} hidden={!msg}>
    {msg}
  </p>
)

const resetTurnstile = () => (window as { turnstile?: { reset: () => void } }).turnstile?.reset()
const TurnstileBox = ({ siteKey }: { siteKey?: string }) =>
  siteKey ? <div className="cf-turnstile field--full" data-sitekey={siteKey} data-language="ko" /> : null

export function ApplyForm(props: {
  slots: SlotOption[]
  preselect?: number
  allergies: readonly Allergy[]
  milkBlock: string
  minPeople: number
  maxGroups: number
  requireGuardian: boolean
  retention: string
  turnstileKey?: string
}) {
  const { slots, preselect, allergies, milkBlock, minPeople, maxGroups, requireGuardian, retention, turnstileKey } = props
  const [state, action, pending] = useActionState<ReserveState, FormData>(reserve, { ok: false, errors: {} })
  const v = state.values ?? {}
  const str = (k: string) => (typeof v[k] === 'string' ? (v[k] as string) : '')
  const e = state.errors
  const [picked, setPicked] = useState<string[]>((v.allergies as string[]) ?? [])
  const milk = picked.includes('milk')
  useEffect(() => {
    if (!state.ok && Object.keys(state.errors).length) resetTurnstile()
  }, [state])

  if (state.ok) {
    const slot = slots.find((x) => x.id === state.slotId)
    const more = Math.max(0, minPeople - (state.held ?? 0))
    return (
      <div className="notice-ok" role="status">
        <h3 className="t-card">신청이 접수됐어요. 전날 저녁에 열리는지 문자로 알려 드려요.</h3>
        <p>전날 저녁까지 인원이 모이지 않으면 다음 모집 회차로 옮겨 드릴지 문자로 여쭤봅니다. 결제는 체험 당일 별관에서 합니다.</p>
        {slot && (
          <>
            <p className="t-card">{more ? `${more}명만 더 모이면 열려요. 친구에게 알려 주세요.` : '이 회차는 열려요. 같이 갈 친구에게도 알려 주세요.'}</p>
            <ShareButton text={`기림목장 평일 버터 만들기 ${slot.dayLabel} ${slot.time}, ${more ? `${more}명만 더 모이면 열려요` : '열려요'}`} slotId={slot.id} />
          </>
        )}
      </div>
    )
  }

  const toggle = (value: string, on: boolean) =>
    setPicked((p) => {
      if (!on) return p.filter((x) => x !== value)
      if (value === 'none') return ['none']
      return [...p.filter((x) => x !== 'none'), value]
    })

  return (
    <form action={action} noValidate>
      {turnstileKey && <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer />}
      <fieldset className="field">
        <legend>모집 중인 회차</legend>
        <ul className="sessions">
          {slots.map((s) => (
            <li className="session" key={s.id} id={`s-${s.id}`}>
              <input
                type="radio"
                name="slotId"
                id={`slot-${s.id}`}
                value={s.id}
                disabled={s.state === 'full'}
                defaultChecked={(str('slotId') || String(preselect ?? '')) === String(s.id)}
                aria-describedby="slot-err"
              />
              <label htmlFor={`slot-${s.id}`} data-state={s.state}>
                <span className="session__when">
                  {s.dayLabel} {s.time}
                </span>
                <span className="meter" role="img" aria-label={`${s.held}명 신청, ${minPeople}명이면 열림, 정원 ${s.capacity}명`}>
                  <span className="meter__fill" style={{ width: `${Math.min(100, (s.held / s.capacity) * 100)}%` }} />
                  <span className="meter__min" style={{ left: `${(minPeople / s.capacity) * 100}%` }} />
                </span>
                <small>{s.label}</small>
              </label>
            </li>
          ))}
        </ul>
        <Err id="slot-err" msg={e.slotId} />
      </fieldset>

      <div className="form" style={{ marginTop: 'var(--s-7)' }}>
        <div className="field">
          <label htmlFor="f-name">보호자 이름</label>
          <input id="f-name" name="name" type="text" autoComplete="name" defaultValue={str('name')} required aria-describedby="f-name-err" aria-invalid={e.name ? true : undefined} />
          <Err id="f-name-err" msg={e.name} />
        </div>
        <div className="field">
          <label htmlFor="f-phone">휴대폰 (문자로 알려 드려요)</label>
          <input id="f-phone" name="phone" type="tel" autoComplete="tel" inputMode="tel" defaultValue={str('phone')} required aria-describedby="f-phone-err" aria-invalid={e.phone ? true : undefined} />
          <Err id="f-phone-err" msg={e.phone} />
        </div>
        <div className="field">
          <label htmlFor="f-headcount">체험 인원 (명)</label>
          <input id="f-headcount" name="headcount" type="number" min={1} max={maxGroups} inputMode="numeric" defaultValue={str('headcount') || '1'} required aria-describedby="f-headcount-err" aria-invalid={e.headcount ? true : undefined} />
          <Err id="f-headcount-err" msg={e.headcount} />
        </div>
        <div className="field">
          <label htmlFor="f-ages">체험하는 아이 나이 (실명은 적지 않아요)</label>
          <input id="f-ages" name="childAges" type="text" placeholder="예: 6살, 8살" defaultValue={str('childAges')} required aria-describedby="f-ages-err" aria-invalid={e.childAges ? true : undefined} />
          <Err id="f-ages-err" msg={e.childAges} />
        </div>

        {requireGuardian && (
          <div className="field field--full check">
            <label>
              <input type="checkbox" name="guardianConfirmed" defaultChecked={str('guardianConfirmed') === 'on'} aria-describedby="f-guardian-err" /> 보호자가 함께 와서 아이와 같이 만듭니다
            </label>
            <Err id="f-guardian-err" msg={e.guardianConfirmed} />
          </div>
        )}

        <fieldset className="field field--full">
          <legend>알레르기 (꼭 골라 주세요)</legend>
          <div className="choice choice--wrap">
            {allergies.map((a) => (
              <label key={a.value}>
                <input type="checkbox" name="allergies" value={a.value} checked={picked.includes(a.value)} onChange={(ev) => toggle(a.value, ev.target.checked)} aria-describedby="f-allergy-err" /> {a.label}
              </label>
            ))}
          </div>
          {milk && (
            <p className="alert" role="alert">
              {milkBlock}
            </p>
          )}
          <Err id="f-allergy-err" msg={milk ? undefined : e.allergies} />
          {picked.includes('other') && (
            <div className="field" style={{ marginTop: 'var(--s-3)' }}>
              <label htmlFor="f-allergy-note">어떤 알레르기인지</label>
              <input id="f-allergy-note" name="allergyNote" type="text" defaultValue={str('allergyNote')} aria-describedby="f-allergy-note-err" aria-invalid={e.allergyNote ? true : undefined} />
              <Err id="f-allergy-note-err" msg={e.allergyNote} />
            </div>
          )}
        </fieldset>

        <fieldset className="field field--full consent">
          <legend>개인정보 수집·이용 동의</legend>
          <dl className="consent__terms">
            <dt>목적</dt>
            <dd>체험 예약 확인과 연락, 알레르기 안전 확인</dd>
            <dt>항목</dt>
            <dd>보호자 이름, 휴대폰, 아이 수·나이, 알레르기 정보</dd>
            <dt>보유기간</dt>
            <dd>{retention}</dd>
          </dl>
          <p className="muted">동의하지 않을 수 있으나, 이 경우 예약 접수가 어렵습니다.</p>
          <label className="check">
            <input type="checkbox" name="privacyConsent" defaultChecked={str('privacyConsent') === 'on'} aria-describedby="f-privacy-err" /> (필수) 위 내용에 동의합니다
          </label>
          <Err id="f-privacy-err" msg={e.privacyConsent} />
          <label className="check">
            <input type="checkbox" name="marketingConsent" defaultChecked={str('marketingConsent') === 'on'} /> (선택) 다음 체험 소식을 문자로 받겠습니다. 원하지 않으시면 동의하지 않으셔도 됩니다.
          </label>
        </fieldset>

        <TurnstileBox siteKey={turnstileKey} />
        <div className="btn-row">
          <button className="btn btn--primary" type="submit" disabled={pending || milk} aria-busy={pending || undefined}>
            평일 버터 만들기 신청하기
          </button>
        </div>
        <p className="form__status" role="status">
          {pending ? '보내는 중' : milk ? '우유·유제품 알레르기가 있으면 신청할 수 없습니다.' : e.form ?? (Object.keys(e).length ? `고칠 칸이 ${Object.keys(e).length}개 있습니다.` : '')}
        </p>
      </div>
    </form>
  )
}

function ShareButton({ text, slotId }: { text: string; slotId: number }) {
  const [done, setDone] = useState('')
  const share = async () => {
    const url = `${location.origin}/?s=${slotId}#apply`
    try {
      if (navigator.share) await navigator.share({ title: '기림목장 평일 버터 만들기', text, url })
      else {
        await navigator.clipboard.writeText(`${text}\n${url}`)
        setDone('링크를 복사했어요. 카카오톡에 붙여 넣어 보내 주세요.')
      }
    } catch {
      setDone(url)
    }
  }
  return (
    <p className="stack-2">
      <button className="btn btn--primary" type="button" onClick={share}>
        이 회차 링크 공유하기
      </button>
      <span role="status">{done}</span>
    </p>
  )
}

export function InquiryForm({ turnstileKey, kind, times = [], minPeople }: { turnstileKey?: string; kind: 'org' | 'party'; times?: string[]; minPeople?: number }) {
  const party = kind === 'party'
  const id = (k: string) => `${kind}-${k}`
  const [state, action, pending] = useActionState<InquiryState, FormData>(inquire, { ok: false, errors: {} })
  const v = state.values ?? {}
  const e = state.errors
  useEffect(() => {
    if (!state.ok && Object.keys(state.errors).length) resetTurnstile()
  }, [state])
  if (state.ok)
    return (
      <div className="notice-ok" role="status">
        <p className="t-card">{party ? '회차 요청을 받았습니다. 밀크샵에서 열 수 있는지 확인해 문자로 알려 드립니다.' : '문의를 받았습니다. 밀크샵에서 담당자 연락처로 연락드립니다.'}</p>
      </div>
    )
  return (
    <form action={action} noValidate>
      <input type="hidden" name="kind" value={kind} />
      <div className="form">
        <div className="field">
          <label htmlFor={id('org')}>{party ? '모임 이름 또는 대표자 이름' : '기관명'}</label>
          <input id={id('org')} name="orgName" type="text" autoComplete={party ? 'name' : 'organization'} defaultValue={v.orgName} aria-describedby={id('org-err')} aria-invalid={e.orgName ? true : undefined} />
          <Err id={id('org-err')} msg={e.orgName} />
        </div>
        <div className="field">
          <label htmlFor={id('contact')}>{party ? '휴대폰' : '담당자 연락처'}</label>
          <input id={id('contact')} name="contact" type="tel" autoComplete="tel" inputMode="tel" defaultValue={v.contact} aria-describedby={id('contact-err')} aria-invalid={e.contact ? true : undefined} />
          <Err id={id('contact-err')} msg={e.contact} />
        </div>
        <div className="field">
          <label htmlFor={id('headcount')}>{party ? `인원 (${minPeople}명 이상)` : '인원'}</label>
          <input id={id('headcount')} name="headcount" type="number" min={party ? minPeople : 1} inputMode="numeric" defaultValue={v.headcount} aria-describedby={id('headcount-err')} aria-invalid={e.headcount ? true : undefined} />
          <Err id={id('headcount-err')} msg={e.headcount} />
        </div>
        <div className="field">
          <label htmlFor={id('date')}>희망 날짜</label>
          <input id={id('date')} name="preferredDate" type="text" placeholder={party ? '예: 1월 13일 수요일' : '예: 1월 셋째 주 수요일 오전'} defaultValue={v.preferredDate} aria-describedby={id('date-err')} aria-invalid={e.preferredDate ? true : undefined} />
          <Err id={id('date-err')} msg={e.preferredDate} />
        </div>
        {party && (
          <div className="field">
            <label htmlFor={id('time')}>희망 회차</label>
            <select id={id('time')} name="preferredTime" defaultValue={v.preferredTime ?? ''} aria-describedby={id('time-err')} aria-invalid={e.preferredTime ? true : undefined}>
              <option value="">고르기</option>
              {times.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <Err id={id('time-err')} msg={e.preferredTime} />
          </div>
        )}
        <TurnstileBox siteKey={turnstileKey} />
        <div className="btn-row">
          <button className="btn btn--secondary" type="submit" disabled={pending}>
            {party ? '우리 모임 회차 요청하기' : '단체 문의 보내기'}
          </button>
        </div>
        <p className="form__status" role="status">
          {pending ? '보내는 중' : e.form ?? (Object.keys(e).length ? `고칠 칸이 ${Object.keys(e).length}개 있습니다.` : '')}
        </p>
      </div>
    </form>
  )
}
