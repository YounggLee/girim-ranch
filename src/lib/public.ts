import config from '@payload-config'
import { getPayload } from 'payload'
import type { Media, Program } from '../payload-types'

export const payloadClient = () => getPayload({ config })

export const mapLink = (address: string) => `https://map.kakao.com/link/search/${encodeURIComponent(address)}`
export const telLink = (phone: string) => `tel:${phone.replace(/[^0-9+]/g, '')}`
export const paragraphs = (text?: string | null) => (text ?? '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
export const lines = (text?: string | null) => (text ?? '').split('\n').map((l) => l.trim()).filter(Boolean)
export const photoOf = (p: Program | { photo?: unknown }) => (typeof p.photo === 'object' && p.photo ? (p.photo as Media) : null)

export async function visiblePrograms() {
  const payload = await payloadClient()
  const { docs } = await payload.find({ collection: 'programs', where: { visible: { equals: true } }, sort: 'sortOrder', pagination: false, depth: 1 })
  return docs
}
