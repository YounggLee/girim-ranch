import type { Payload } from 'payload'

export const siteUrl = () => (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000').replace(/\/$/, '')
export const cancelUrl = (token: string) => `${siteUrl()}/cancel/${token}`
export const getSettings = (payload: Payload) => payload.findGlobal({ slug: 'siteSettings', depth: 0 })
export const won = (n: number) => `${n.toLocaleString('ko-KR')}원`
