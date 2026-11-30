import { timingSafeEqual } from 'crypto'
import { postgresAdapter } from '@payloadcms/db-postgres'
import { resendAdapter } from '@payloadcms/email-resend'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { ko } from '@payloadcms/translations/languages/ko'
import path from 'path'
import { buildConfig } from 'payload'
import sharp from 'sharp'
import { fileURLToPath } from 'url'

import { ClosedDays } from './collections/ClosedDays'
import { Media } from './collections/Media'
import { Programs } from './collections/Programs'
import { Reservations } from './collections/Reservations'
import { Slots } from './collections/Slots'
import { Users } from './collections/Users'
import { SiteSettings } from './globals/SiteSettings'
import { migrations } from './migrations'
import { consoleEmail } from './lib/consoleEmail'
import { sendReminders } from './lib/reservations'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

const bearerMatches = (header: string | null) => {
  const secret = process.env.CRON_SECRET
  if (!secret || !header) return false
  const a = Buffer.from(header)
  const b = Buffer.from(`Bearer ${secret}`)
  return a.length === b.length && timingSafeEqual(a, b)
}

export default buildConfig({
  // serverURL also becomes Payload's csrf allowlist, and then a cookie on a request without Origin needs Sec-Fetch-Site.
  // Browsers send neither on a same-origin GET over plain http (not a secure context), so the admin would bounce back
  // to the login screen. Only hand it over on https; mail links use siteUrl() instead.
  serverURL: process.env.SERVER_URL?.startsWith('https://') ? process.env.SERVER_URL : '',
  admin: {
    user: Users.slug,
    importMap: { baseDir: path.resolve(dirname) },
    meta: { titleSuffix: ' · 기림목장 관리' },
    // The dashboard is OpsDashboard alone; the sidebar already lists every collection, so no collection cards below it.
    dashboard: { widgets: [], defaultLayout: [] },
    components: { beforeDashboard: ['/components/OpsDashboard'], beforeNavLinks: ['/components/NavHome'] },
  },
  i18n: { supportedLanguages: { ko }, fallbackLanguage: 'ko' },
  collections: [Reservations, Slots, Programs, ClosedDays, Users, Media],
  globals: [SiteSettings],
  endpoints: [
    {
      path: '/cron/reminders',
      method: 'post',
      handler: async (req) => {
        if (!bearerMatches(req.headers.get('authorization'))) return Response.json({ error: 'unauthorized' }, { status: 401 })
        return Response.json(await sendReminders(req.payload))
      },
    },
  ],
  editor: lexicalEditor(),
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: { outputFile: path.resolve(dirname, 'payload-types.ts') },
  // Production applies pending migrations on start; development keeps pushing the schema.
  db: postgresAdapter({ pool: { connectionString: process.env.DATABASE_URL || '' }, prodMigrations: migrations }),
  email: process.env.RESEND_API_KEY
    ? resendAdapter({
        apiKey: process.env.RESEND_API_KEY,
        defaultFromAddress: process.env.EMAIL_FROM || 'noreply@example.com',
        defaultFromName: '기림목장',
      })
    : consoleEmail,
  sharp,
  graphQL: { disable: true },
  plugins: [],
})
