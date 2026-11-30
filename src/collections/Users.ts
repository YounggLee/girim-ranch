import type { Access, CollectionConfig } from 'payload'

type Role = 'owner' | 'staff'
export const roleOf = (user: unknown) => (user as { role?: Role } | null)?.role
const isOwner: Access = ({ req }) => roleOf(req.user) === 'owner'
// The owner manages accounts; anyone may read and update their own account (password).
const ownerOrSelf: Access = ({ req }) => (roleOf(req.user) === 'owner' ? true : req.user ? { id: { equals: req.user.id } } : false)

export const Users: CollectionConfig = {
  slug: 'users',
  labels: { singular: '계정', plural: '직원 계정' },
  admin: { useAsTitle: 'email', defaultColumns: ['email', 'name', 'role'], group: '운영 설정' },
  auth: true,
  access: { create: isOwner, delete: isOwner, read: ownerOrSelf, update: ownerOrSelf },
  fields: [
    { name: 'name', label: '이름', type: 'text' },
    {
      name: 'role',
      label: '역할',
      type: 'select',
      required: true,
      defaultValue: 'staff',
      options: [
        { label: '직원 (신청 확인, 확정 연락, 회차 관리, 체험 진행)', value: 'staff' },
        { label: '대표 (전체 현황 보기, 계정 관리)', value: 'owner' },
      ],
      // Only the owner hands out roles, so staff cannot promote themselves.
      access: { update: ({ req }) => roleOf(req.user) === 'owner' },
    },
  ],
}
