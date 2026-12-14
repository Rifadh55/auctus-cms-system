import type { Access, FieldAccess } from 'payload'

export type Role = 'super-admin' | 'admin' | 'sales'

export const hasRole = (user: unknown, ...roles: Role[]): boolean => {
  const role = (user as { role?: Role | null } | null | undefined)?.role
  return Boolean(role && roles.includes(role))
}

export const superAdminOnly: Access = ({ req }) => hasRole(req.user, 'super-admin')

export const contentEditors: Access = ({ req }) => hasRole(req.user, 'super-admin', 'admin')

export const leadReaders: Access = ({ req }) => hasRole(req.user, 'super-admin', 'admin', 'sales')

// Visitors and the site build only see published content; editors also see drafts.
export const publishedOrEditor: Access = ({ req }) => {
  if (hasRole(req.user, 'super-admin', 'admin')) return true
  return { _status: { equals: 'published' } }
}

export const superAdminField: FieldAccess = ({ req }) => hasRole(req.user, 'super-admin')
