import type { CollectionConfig } from 'payload'
import { hasRole, superAdminField, superAdminOnly } from '../access'

export const Users: CollectionConfig = {
  slug: 'users',
  labels: { singular: 'Pengguna', plural: 'Pengguna' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'email', 'role'],
    group: 'Pengaturan',
    // Only Super Admins manage users, so hide the menu from everyone else.
    hidden: ({ user }) => !hasRole(user, 'super-admin'),
  },
  auth: true,
  access: {
    read: ({ req }) => {
      if (hasRole(req.user, 'super-admin')) return true
      if (!req.user) return false
      return { id: { equals: req.user.id } }
    },
    create: superAdminOnly,
    update: ({ req }) => {
      if (hasRole(req.user, 'super-admin')) return true
      if (!req.user) return false
      return { id: { equals: req.user.id } }
    },
    delete: superAdminOnly,
  },
  fields: [
    { name: 'name', label: 'Nama', type: 'text', required: true },
    {
      name: 'role',
      label: 'Peran',
      type: 'select',
      required: true,
      defaultValue: 'admin',
      saveToJWT: true,
      // A user can edit their own name and password, but never their own role.
      access: { create: superAdminField, update: superAdminField },
      options: [
        { label: 'Super Admin', value: 'super-admin' },
        { label: 'Admin', value: 'admin' },
        { label: 'Sales', value: 'sales' },
      ],
    },
  ],
}
