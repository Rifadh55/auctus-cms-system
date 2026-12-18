import type { CollectionConfig } from 'payload'
import { contentEditors } from '../access'
import { invalidateSiteContent } from '../site/siteContent'

export const Industries: CollectionConfig = {
  slug: 'industries',
  labels: { singular: 'Industri', plural: 'Industri' },
  // No menu entry: industries are picked, added (+) and renamed (pencil) right from the case study form.
  admin: { useAsTitle: 'title', group: false },
  access: {
    read: () => true,
    create: contentEditors,
    update: contentEditors,
    delete: contentEditors,
  },
  hooks: {
    // Renaming an industry changes the label on every case study card.
    afterChange: [() => invalidateSiteContent()],
    afterDelete: [() => invalidateSiteContent()],
  },
  fields: [{ name: 'title', label: 'Nama industri', type: 'text', required: true, unique: true }],
}
