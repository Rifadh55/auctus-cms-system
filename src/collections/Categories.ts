import type { CollectionConfig } from 'payload'
import { contentEditors } from '../access'
import { scheduleSiteSync } from '../site/syncContent'

export const Categories: CollectionConfig = {
  slug: 'categories',
  labels: { singular: 'Kategori', plural: 'Kategori Journal' },
  admin: { useAsTitle: 'title', group: 'Konten' },
  access: {
    read: () => true,
    create: contentEditors,
    update: contentEditors,
    delete: contentEditors,
  },
  hooks: {
    // Renaming a category changes the label on every article card.
    afterChange: [({ req }) => scheduleSiteSync(req.payload)],
  },
  fields: [{ name: 'title', label: 'Nama kategori', type: 'text', required: true, unique: true }],
}
