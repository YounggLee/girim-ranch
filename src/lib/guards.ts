import { sql } from '@payloadcms/db-postgres'
import { APIError, type PayloadRequest } from 'payload'

/** The drizzle handle of req's transaction, or the pool when there is none. */
export async function dbOf(req: PayloadRequest) {
  const db = req.payload.db as any
  const id = await req.transactionID
  return id && db.sessions[id] ? db.sessions[id].db : db.drizzle
}

export const refuse = (message: string) => new APIError(message, 400, undefined, true)

/** requested + confirmed reservations on the given slots, or on every slot of one KST day. */
export async function heldCount(req: PayloadRequest, where: { slotId: number } | { day: string }) {
  const db = await dbOf(req)
  const cond = 'slotId' in where ? sql`r.slot_id = ${where.slotId}` : sql`s.day = ${where.day}`
  const { rows } = await db.execute(sql`
    SELECT count(*)::int AS n FROM reservations r JOIN slots s ON s.id = r.slot_id
    WHERE ${cond} AND r.status IN ('requested', 'confirmed')`)
  return rows[0].n as number
}
