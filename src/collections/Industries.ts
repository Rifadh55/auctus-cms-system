import type { CollectionConfig } from 'payload'
import { contentEditors } from '../access'
import { scheduleSiteSync } from '../site/syncContent'

export const Industries: CollectionConfig = {
  slug: 'industries',
  labels: { singular: 'Industri', plural: 'Industri' },
  admin: { useAsTitle: 'title', group: 'Konten' },
  access: {
    read: () => true,
    create: contentEditors,
    update: contentEditors,
    delete: contentEditors,
  },
  hooks: {
    // Renaming an industry changes the label on every case study card.
    afterChange: [({ req }) => scheduleSiteSync(req.payload)],
  },
  fields: [{ name: 'title', label: 'Nama industri', type: 'text', required: true, unique: true }],
}
