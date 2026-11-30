import type { Payload, PayloadRequest } from 'payload'
import type { Program, Reservation, Slot } from '../payload-types'
import { formatSlot } from './time'
import { cancelUrl, getSettings, siteUrl } from './site'

type Full = Reservation & { slot: Slot & { program: Program } }

const summary = (r: Full) =>
  [
    `프로그램: ${r.slot.program.name}`,
    `일시: ${formatSlot(r.slot.day!, r.slot.startTime)}`,
    `인원: ${r.headcount}명${r.type === 'group' ? ` (단체 · ${r.company})` : ''}`,
    `신청자: ${r.name} / ${r.phone}`,
  ].join('\n')

async function send(payload: Payload, to: string, subject: string, lines: (string | false | null | undefined)[]) {
  await payload.sendEmail({ to, subject: `[기림목장] ${subject}`, text: lines.filter((l) => l !== false && l != null).join('\n') })
}

/** Loads the reservation with its slot and program so every mail has the same facts. */
export async function loadFull(payload: Payload, id: number, req?: PayloadRequest) {
  return (await payload.findByID({ collection: 'reservations', id, depth: 2, overrideAccess: true, req })) as Full
}

/** The owner's alert and the customer's receipt fail independently: a bad customer address never hides a new request. */
export async function mailRequested(payload: Payload, r: Full) {
  const s = await getSettings(payload)
  const results = await Promise.allSettled([
    s.ownerEmail &&
      send(payload, s.ownerEmail, `새 예약 신청 · ${r.slot.label}`, [
        summary(r),
        `이메일: ${r.email}`,
        r.request && `요청 사항: ${r.request}`,
        '',
        `확정·거절: ${siteUrl()}/admin/collections/reservations/${r.id}`,
      ]),
    send(payload, r.email, '예약 신청을 받았습니다', [
      `${r.name}님, 예약 신청을 받았습니다. 목장에서 확인한 뒤 확정 메일을 보내 드립니다.`,
      '',
      summary(r),
      '',
      r.type === 'group' && s.depositAccount && `단체 예약금 안내\n${s.depositAccount}\n`,
      '결제는 체험 당일 현장에서 합니다.',
      `신청 취소: ${cancelUrl(r.cancelToken!)}`,
      s.phone && `문의: ${s.phone}`,
    ]),
  ])
  for (const x of results) if (x.status === 'rejected') payload.logger.error({ err: x.reason, msg: `예약 ${r.id} 접수 메일 발송 실패` })
}

export async function mailConfirmed(payload: Payload, r: Full) {
  const s = await getSettings(payload)
  await send(payload, r.email, '예약이 확정되었습니다', [
    `${r.name}님, 예약이 확정되었습니다.`,
    '',
    summary(r),
    '',
    s.address && `오시는 길: ${s.address}`,
    '결제는 체험 당일 현장에서 합니다.',
    `예약 취소: ${cancelUrl(r.cancelToken!)}`,
    s.phone && `문의: ${s.phone}`,
  ])
}

export async function mailRejected(payload: Payload, r: Full) {
  const s = await getSettings(payload)
  await send(payload, r.email, '예약을 받지 못했습니다', [
    `${r.name}님, 죄송합니다. 신청하신 시간에는 예약을 받을 수 없습니다.`,
    '',
    summary(r),
    '',
    `다른 시간 보기: ${siteUrl()}/#programs`,
    s.phone && `문의: ${s.phone}`,
  ])
}

export async function mailCancelledByRanch(payload: Payload, r: Full) {
  const s = await getSettings(payload)
  await send(payload, r.email, '예약이 취소되었습니다', [
    `${r.name}님, 죄송합니다. 목장 사정으로 아래 예약을 취소했습니다.`,
    '',
    summary(r),
    '',
    `다른 시간 보기: ${siteUrl()}/#programs`,
    s.phone && `문의: ${s.phone}`,
  ])
}

export async function mailReminder(payload: Payload, r: Full) {
  const s = await getSettings(payload)
  await send(payload, r.email, '내일 체험이 있습니다', [
    `${r.name}님, 내일 기림목장 체험이 있습니다.`,
    '',
    summary(r),
    '',
    s.address && `오시는 길: ${s.address}`,
    `오실 수 없으면 미리 취소해 주세요: ${cancelUrl(r.cancelToken!)}`,
    s.phone && `문의: ${s.phone}`,
  ])
}
