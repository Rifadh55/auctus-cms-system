import type { CollectionConfig } from 'payload'
import { leadReaders, superAdminOnly } from '../access'

export const Leads: CollectionConfig = {
  slug: 'leads',
  labels: { singular: 'Lead', plural: 'Leads' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'brand', 'email', 'status', 'createdAt'],
    // Shown at the top of the side menu by components/admin/NavTop.tsx instead of in a group.
    group: false,
  },
  defaultSort: '-createdAt',
  access: {
    read: leadReaders,
    update: leadReaders,
    // Leads only come in through the /api/contact endpoint, never from the admin or the public API.
    create: () => false,
    delete: superAdminOnly,
  },
  // What the visitor sent is kept exactly as sent; staff only change status and notes.
  fields: [
    { name: 'name', label: 'Nama', type: 'text', required: true, admin: { readOnly: true }, access: { update: () => false } },
    { name: 'brand', label: 'Brand', type: 'text', required: true, admin: { readOnly: true }, access: { update: () => false } },
    { name: 'email', label: 'Email', type: 'email', required: true, admin: { readOnly: true }, access: { update: () => false } },
    { name: 'message', label: 'Yang mau dikembangkan', type: 'textarea', admin: { readOnly: true }, access: { update: () => false } },
    {
      name: 'consent',
      label: 'Setuju data dipakai sesuai Kebijakan Privasi',
      type: 'checkbox',
      admin: { readOnly: true },
      access: { update: () => false },
    },
    {
      name: 'status',
      label: 'Status',
      type: 'select',
      defaultValue: 'new',
      admin: { position: 'sidebar' },
      options: [
        { label: 'Baru', value: 'new' },
        { label: 'Sudah dihubungi', value: 'contacted' },
      ],
    },
    { name: 'notes', label: 'Catatan internal', type: 'textarea', admin: { position: 'sidebar' } },
  ],
}
