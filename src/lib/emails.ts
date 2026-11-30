import type { Payload, PayloadRequest } from 'payload'
import type { Inquiry, Program, Reservation, Slot } from '../payload-types'
import { ALLERGIES } from './booking'
import { formatSlot } from './time'
import { cancelUrl, getSettings, siteUrl } from './site'

type Full = Reservation & { slot: Slot & { program: Program } }

const allergyText = (r: Reservation) =>
  (r.allergies ?? []).map((a) => ALLERGIES.find((x) => x.value === a)?.label ?? a).join(', ') + (r.allergyNote ? ` (${r.allergyNote})` : '')

const summary = (r: Full) =>
  [
    `체험: ${r.slot.program.name}`,
    `일시: ${formatSlot(r.slot.day!, r.slot.startTime)}`,
    `인원: ${r.headcount}명 (아이 나이: ${r.childAges})`,
    `알레르기: ${allergyText(r)}`,
    `보호자: ${r.name} / ${r.phone}`,
  ].join('\n')

async function send(payload: Payload, to: string, subject: string, lines: (string | false | null | undefined)[]) {
  await payload.sendEmail({ to, subject: `[기림목장] ${subject}`, text: lines.filter((l) => l !== false && l != null).join('\n') })
}

/** Loads the reservation with its slot and program so every mail has the same facts. */
export async function loadFull(payload: Payload, id: number, req?: PayloadRequest) {
  return (await payload.findByID({ collection: 'reservations', id, depth: 2, overrideAccess: true, req })) as Full
}

/** The owner's alert for a new application. The page collects no email, so the customer hears by text message. */
export async function mailRequested(payload: Payload, r: Full) {
  const s = await getSettings(payload)
  if (!s.ownerEmail) return
  await send(payload, s.ownerEmail, `평일 신청 · ${r.slot.label}`, [
    summary(r),
    `소식 안내 동의: ${r.marketingConsent ? '예' : '아니오'}`,
    '',
    `신청 목록: ${siteUrl()}/admin/collections/reservations?where[status][equals]=requested&sort=startsAt`,
  ])
}

export async function mailInquiry(payload: Payload, q: Inquiry) {
  const s = await getSettings(payload)
  if (!s.ownerEmail) return
  await send(payload, s.ownerEmail, `${q.kind === 'party' ? '모임 회차 요청' : '기관·단체 문의'} · ${q.orgName}`, [
    `종류: ${q.kind === 'party' ? '우리 모임으로 회차 열기' : '기관·단체 문의'}`,
    `이름: ${q.orgName}`,
    `담당자 연락처: ${q.contact}`,
    `인원: ${q.headcount}명`,
    `희망 날짜: ${q.preferredDate}${q.preferredTime ? ` ${q.preferredTime}` : ''}`,
    '',
    `문의 목록: ${siteUrl()}/admin/collections/inquiries`,
  ])
}

// The mails below go only to a reservation the owner gave an email address in the admin.

export async function mailConfirmed(payload: Payload, r: Full) {
  if (!r.email) return
  const s = await getSettings(payload)
  await send(payload, r.email, '체험이 열립니다', [
    `${r.name}님, 신청하신 날 체험이 열립니다.`,
    '',
    summary(r),
    '',
    s.address && `오는 길: ${s.address} (별관)`,
    '결제는 체험 당일 현장에서 합니다.',
    `신청 취소: ${cancelUrl(r.cancelToken!)}`,
    s.phone && `문의: ${s.phone}`,
  ])
}

export async function mailRejected(payload: Payload, r: Full) {
  if (!r.email) return
  const s = await getSettings(payload)
  await send(payload, r.email, '체험이 열리지 않습니다', [
    `${r.name}님, 죄송합니다. 신청하신 날에는 체험을 열지 못합니다.`,
    '',
    summary(r),
    '',
    `다른 날 보기: ${siteUrl()}/#apply`,
    s.phone && `문의: ${s.phone}`,
  ])
}

export async function mailCancelledByRanch(payload: Payload, r: Full) {
  if (!r.email) return
  const s = await getSettings(payload)
  await send(payload, r.email, '신청이 취소되었습니다', [
    `${r.name}님, 죄송합니다. 목장 사정으로 아래 신청을 취소했습니다.`,
    '',
    summary(r),
    '',
    `다른 날 보기: ${siteUrl()}/#apply`,
    s.phone && `문의: ${s.phone}`,
  ])
}

export async function mailReminder(payload: Payload, r: Full) {
  if (!r.email) return
  const s = await getSettings(payload)
  await send(payload, r.email, '내일 체험이 있습니다', [
    `${r.name}님, 내일 기림목장 체험이 있습니다.`,
    '',
    summary(r),
    '',
    s.address && `오는 길: ${s.address} (별관)`,
    `오실 수 없으면 미리 취소해 주세요: ${cancelUrl(r.cancelToken!)}`,
    s.phone && `문의: ${s.phone}`,
  ])
}
