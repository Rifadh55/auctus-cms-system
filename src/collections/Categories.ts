import type { CollectionConfig } from 'payload'
import { contentEditors } from '../access'
import { invalidateSiteContent } from '../site/siteContent'

export const Categories: CollectionConfig = {
  slug: 'categories',
  labels: { singular: 'Kategori', plural: 'Kategori Journal' },
  // No menu entry: categories are picked, added (+) and renamed (pencil) right from the article form.
  admin: { useAsTitle: 'title', group: false },
  access: {
    read: () => true,
    create: contentEditors,
    update: contentEditors,
    delete: contentEditors,
  },
  hooks: {
    // Renaming a category changes the label on every article card.
    afterChange: [() => invalidateSiteContent()],
    afterDelete: [() => invalidateSiteContent()],
  },
  fields: [{ name: 'title', label: 'Nama kategori', type: 'text', required: true, unique: true }],
}
