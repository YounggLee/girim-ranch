'use server'
import { headers } from 'next/headers'
import { createInquiry, createReservation, findCancelPath, heldOn, ReservationError, validateInput, validateInquiry, type FieldErrors, type InquiryErrors, type ReservationInput } from '@/lib/reservations'
import { payloadClient } from '@/lib/public'
import { verifyTurnstile } from '@/lib/turnstile'

export type ReserveState = { ok: boolean; errors: FieldErrors; values?: Record<string, string | string[]>; slotId?: number; held?: number; cancelPath?: string }
export type InquiryState = { ok: boolean; errors: InquiryErrors; values?: Record<string, string> }

const str = (f: FormData, k: string) => String(f.get(k) ?? '')

async function human(form: FormData) {
  const h = await headers()
  const ip = h.get('cf-connecting-ip') ?? h.get('x-forwarded-for')?.split(',')[0]?.trim()
  return verifyTurnstile(str(form, 'cf-turnstile-response'), ip)
}
const BOT = '자동 입력 방지 확인에 실패했습니다. 잠시 뒤 다시 신청해 주세요.'

export async function reserve(_prev: ReserveState, form: FormData): Promise<ReserveState> {
  const values: Record<string, string | string[]> = Object.fromEntries(
    ['slotId', 'headcount', 'name', 'phone', 'childAges', 'allergyNote', 'guardianConfirmed', 'privacyConsent', 'marketingConsent'].map((k) => [k, str(form, k)]),
  )
  values.allergies = form.getAll('allergies').map(String)
  const input: Partial<ReservationInput> = {
    slotId: Number(values.slotId) || NaN,
    headcount: Number(values.headcount) || 0,
    name: values.name as string,
    phone: values.phone as string,
    childAges: values.childAges as string,
    allergies: values.allergies,
    allergyNote: values.allergyNote as string,
    guardianConfirmed: values.guardianConfirmed === 'on',
    privacyConsent: values.privacyConsent === 'on',
    marketingConsent: values.marketingConsent === 'on',
  }
  // Field errors first: a Turnstile token can be redeemed only once, so it is spent only on a form that can go through.
  const fieldErrors = validateInput(input)
  if (Object.keys(fieldErrors).length) return { ok: false, values, errors: fieldErrors }
  if (!(await human(form))) return { ok: false, values, errors: { form: BOT } }
  try {
    const payload = await payloadClient()
    const id = await createReservation(payload, input)
    return { ok: true, errors: {}, slotId: input.slotId, held: await heldOn(payload, input.slotId!), cancelPath: await findCancelPath(payload, id) }
  } catch (e) {
    if (e instanceof ReservationError) return { ok: false, values, errors: e.errors }
    console.error(e)
    return { ok: false, values, errors: { form: '신청을 저장하지 못했습니다. 잠시 뒤 다시 시도하거나 전화로 문의해 주세요.' } }
  }
}

export async function inquire(_prev: InquiryState, form: FormData): Promise<InquiryState> {
  const values = Object.fromEntries(['kind', 'orgName', 'contact', 'headcount', 'preferredDate', 'preferredTime'].map((k) => [k, str(form, k)]))
  const input = { ...values, kind: values.kind as 'org' | 'party', headcount: Number(values.headcount) || 0 }
  const fieldErrors = validateInquiry(input)
  if (Object.keys(fieldErrors).length) return { ok: false, values, errors: fieldErrors }
  if (!(await human(form))) return { ok: false, values, errors: { form: BOT } }
  try {
    const r = await createInquiry(await payloadClient(), input)
    return r.ok ? { ok: true, errors: {} } : { ok: false, values, errors: r.errors }
  } catch (e) {
    console.error(e)
    return { ok: false, values, errors: { form: '문의를 저장하지 못했습니다. 전화로 문의해 주세요.' } }
  }
}
