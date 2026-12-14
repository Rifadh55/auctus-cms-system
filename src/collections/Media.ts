import type { CollectionConfig } from 'payload'
import { contentEditors } from '../access'
import { MEDIA_DIR } from '../mediaDir'
import { scheduleSiteSync } from '../site/syncContent'


export const Media: CollectionConfig = {
  slug: 'media',
  labels: { singular: 'Gambar', plural: 'Gambar' },
  admin: { group: 'Konten' },
  access: {
    read: () => true,
    create: contentEditors,
    update: contentEditors,
    delete: contentEditors,
  },
  hooks: {
    // A new focal point or alt text must reach the site too.
    afterChange: [({ req, operation }) => operation === 'update' && scheduleSiteSync(req.payload)],
  },
  fields: [
    {
      name: 'alt',
      label: 'Teks pengganti (alt)',
      type: 'text',
      admin: { description: 'Deskripsi singkat gambar untuk Google dan pembaca layar. Boleh kosong.' },
    },
  ],
  upload: {
    staticDir: MEDIA_DIR,
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    focalPoint: true,
    // Smaller copies so the site never ships the original upload.
    imageSizes: [
      { name: 'card', width: 1200, height: 900, formatOptions: { format: 'webp' } },
      { name: 'wide', width: 2400, formatOptions: { format: 'webp' } },
    ],
    adminThumbnail: 'card',
  },
}
