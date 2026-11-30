import type { EmailAdapter } from 'payload'

/** Without RESEND_API_KEY, mails are printed in full so the links in them can be followed locally. */
export const consoleEmail: EmailAdapter = ({ payload }) => ({
  name: 'console',
  defaultFromAddress: 'noreply@localhost',
  defaultFromName: '기림목장',
  sendEmail: async (m) => {
    payload.logger.info(`\n===== 메일 (콘솔) =====\n받는 사람: ${m.to}\n제목: ${m.subject}\n\n${m.text}\n======================`)
  },
})
