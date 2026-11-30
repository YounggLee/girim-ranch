/**
 * Creates an account from ADMIN_EMAIL and ADMIN_PASSWORD (ADMIN_ROLE=staff for a staff account, else the owner), so a fresh deploy never leaves
 * Payload's open "create first user" screen to whoever reaches /admin first. Usage: pnpm create-admin
 */
import { getPayload } from 'payload'
import config from './payload.config'

const email = process.env.ADMIN_EMAIL
const password = process.env.ADMIN_PASSWORD
if (!email || !password || password.length < 12) {
  console.error('ADMIN_EMAIL과 12자 이상의 ADMIN_PASSWORD를 환경 변수로 주세요.')
  process.exit(1)
}
const payload = await getPayload({ config })
const { totalDocs } = await payload.count({ collection: 'users', where: { email: { equals: email } } })
if (totalDocs) payload.logger.info(`${email} 계정이 이미 있습니다.`)
else {
  await payload.create({ collection: 'users', data: { email, password, role: process.env.ADMIN_ROLE === 'staff' ? 'staff' : 'owner' } })
  payload.logger.info(`${email} 관리자 계정을 만들었습니다.`)
}
process.exit(0)
