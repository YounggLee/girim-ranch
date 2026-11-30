import 'dotenv/config'

// Tests truncate tables, so they never run against the development database.
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || 'postgres://girim:girim@localhost:5432/girim_test'
process.env.PAYLOAD_SECRET ||= 'test-secret'
process.env.CRON_SECRET = 'test-cron-secret'
delete process.env.RESEND_API_KEY
