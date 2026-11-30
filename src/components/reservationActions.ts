'use server'
import config from '@payload-config'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'

/**
 * The dashboard's 확정·거절 buttons. Runs as the signed-in user with access control on, so the collection's
 * status rules, seat check and customer mail apply exactly as when the status is changed on the edit screen.
 */
export async function setReservationStatus(formData: FormData) {
  const id = Number(formData.get('id'))
  const status = String(formData.get('status'))
  if (!id || !['confirmed', 'rejected'].includes(status)) redirect('/admin')
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: await headers() })
  if (!user) redirect('/admin/login')
  let msg: string
  let failed = false
  try {
    const doc = await payload.update({ collection: 'reservations', id, data: { status: status as 'confirmed' | 'rejected' }, user, overrideAccess: false })
    msg = `${doc.name} 님 신청을 ${status === 'confirmed' ? '확정' : '거절'}했습니다.`
  } catch (err) {
    msg = err instanceof Error ? err.message : '바꾸지 못했습니다. 화면을 새로 고쳐 주세요.'
    failed = true
  }
  redirect(`/admin?msg=${encodeURIComponent(msg)}${failed ? '&failed=1' : ''}`)
}
