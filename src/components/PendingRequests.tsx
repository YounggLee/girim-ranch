import type { ServerProps } from 'payload'
import React from 'react'

/** Above the admin dashboard: how many requests wait for the owner's answer, linked to that filtered list. */
export default async function PendingRequests({ payload }: ServerProps) {
  const { totalDocs } = await payload.count({ collection: 'reservations', where: { status: { equals: 'requested' } } })
  const href = '/admin/collections/reservations?where[status][equals]=requested&sort=startsAt'
  return (
    <div style={{ marginBottom: 'var(--base)', padding: 'calc(var(--base) * 0.8) var(--base)', border: '1px solid var(--theme-elevation-150)', borderRadius: 4 }}>
      {totalDocs ? (
        <a href={href} style={{ fontSize: 18, fontWeight: 500 }}>
          확정을 기다리는 예약 신청 {totalDocs}건 보기 →
        </a>
      ) : (
        <span style={{ fontSize: 18 }}>확정을 기다리는 예약 신청이 없습니다.</span>
      )}
    </div>
  )
}
