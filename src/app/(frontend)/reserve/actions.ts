'use server'
import { headers } from 'next/headers'
import { createReservation, ReservationError, validateInput, type FieldErrors, type ReservationInput } from '@/lib/reservations'
import { payloadClient } from '@/lib/public'
import { verifyTurnstile } from '@/lib/turnstile'

export type ReserveState = { ok: boolean; errors: FieldErrors; values?: Record<string, string> }

const str = (f: FormData, k: string) => String(f.get(k) ?? '')

export async function reserve(_prev: ReserveState, form: FormData): Promise<ReserveState> {
  const values = Object.fromEntries(['slotId', 'headcount', 'type', 'name', 'phone', 'email', 'company', 'contactPerson', 'request'].map((k) => [k, str(form, k)]))
  const input: Partial<ReservationInput> = {
    slotId: Number(values.slotId) || NaN,
    headcount: Number(values.headcount) || 0,
    type: values.type as 'individual' | 'group',
    name: values.name,
    phone: values.phone,
    email: values.email,
    company: values.company,
    contactPerson: values.contactPerson,
    request: values.request,
  }
  // Field errors first: a Turnstile token can be redeemed only once, so it is spent only on a form that can go through.
  const fieldErrors = validateInput(input)
  if (Object.keys(fieldErrors).length) return { ok: false, values, errors: fieldErrors }
  const h = await headers()
  const ip = h.get('cf-connecting-ip') ?? h.get('x-forwarded-for')?.split(',')[0]?.trim()
  if (!(await verifyTurnstile(str(form, 'cf-turnstile-response'), ip))) {
    return { ok: false, values, errors: { form: '자동 입력 방지 확인에 실패했습니다. 잠시 뒤 다시 신청해 주세요.' } }
  }
  try {
    await createReservation(await payloadClient(), input)
    return { ok: true, errors: {} }
  } catch (e) {
    if (e instanceof ReservationError) return { ok: false, values, errors: e.errors }
    console.error(e)
    return { ok: false, values, errors: { form: '신청을 저장하지 못했습니다. 잠시 뒤 다시 시도하거나 전화로 문의해 주세요.' } }
  }
}
