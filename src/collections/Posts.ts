import type { Block, CollectionConfig } from 'payload'
import { BlocksFeature, HeadingFeature, lexicalEditor } from '@payloadcms/richtext-lexical'
import { contentEditors, publishedOrEditor } from '../access'
import { scheduleSiteSync } from '../site/syncContent'
import { slugify } from '../site/slugify'
import { YOUTUBE_URL } from '../site/youtube'

const YouTube: Block = {
  slug: 'youtube',
  labels: { singular: 'Video YouTube', plural: 'Video YouTube' },
  fields: [
    {
      name: 'url',
      label: 'Link YouTube',
      type: 'text',
      required: true,
      validate: (v: unknown) =>
        typeof v === 'string' && YOUTUBE_URL.test(v)
          ? true
          : 'Tempel link video YouTube, contoh https://www.youtube.com/watch?v=abc123',
    },
  ],
}

const Callout: Block = {
  slug: 'callout',
  labels: { singular: 'Kotak sorotan', plural: 'Kotak sorotan' },
  fields: [{ name: 'text', label: 'Isi', type: 'textarea', required: true }],
}

export const Posts: CollectionConfig = {
  slug: 'posts',
  labels: { singular: 'Artikel', plural: 'Journal' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'category', 'publishedAt', '_status'],
    group: 'Konten',
  },
  defaultSort: '-publishedAt',
  versions: { drafts: { schedulePublish: true }, maxPerDoc: 50 },
  access: {
    read: publishedOrEditor,
    create: contentEditors,
    update: contentEditors,
    delete: contentEditors,
  },
  hooks: {
    beforeChange: [
      // "Tanggal terbit otomatis": stamp the date the first time an article goes live.
      ({ data }) => {
        if (data._status === 'published' && !data.publishedAt) data.publishedAt = new Date().toISOString()
        return data
      },
    ],
    afterChange: [({ req }) => scheduleSiteSync(req.payload)],
    afterDelete: [({ req }) => scheduleSiteSync(req.payload)],
  },
  fields: [
    { name: 'title', label: 'Judul', type: 'text', required: true },
    {
      name: 'slug',
      label: 'Alamat halaman',
      type: 'text',
      unique: true,
      index: true,
      admin: { position: 'sidebar', description: 'Otomatis dari judul. Contoh: /journal/live-selling-indonesia' },
      hooks: {
        beforeValidate: [({ value, data }) => (value ? slugify(value) : slugify(data?.title ?? ''))],
      },
    },
    {
      name: 'excerpt',
      label: 'Ringkasan',
      type: 'textarea',
      required: true,
      maxLength: 300,
      admin: { description: '1–2 kalimat di bawah judul pada kartu.' },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'category',
          label: 'Kategori',
          type: 'relationship',
          relationTo: 'categories',
          required: true,
          admin: { description: 'Belum ada? Klik + buat nambah kategori baru.' },
        },
        { name: 'author', label: 'Penulis', type: 'text' },
      ],
    },
    {
      name: 'cover',
      label: 'Gambar sampul',
      type: 'upload',
      relationTo: 'media',
      required: true,
      admin: { description: 'Disarankan 1600 × 1200 px.' },
    },
    {
      name: 'content',
      label: 'Isi artikel',
      type: 'richText',
      required: true,
      editor: lexicalEditor({
        features: ({ defaultFeatures }) => [
          ...defaultFeatures.filter((f) => !['heading', 'relationship', 'checklist', 'inlineCode'].includes(f.key)),
          HeadingFeature({ enabledHeadingSizes: ['h2', 'h3'] }),
          BlocksFeature({ blocks: [YouTube, Callout] }),
        ],
      }),
    },
    {
      name: 'publishedAt',
      label: 'Tanggal terbit',
      type: 'date',
      admin: {
        position: 'sidebar',
        date: { pickerAppearance: 'dayOnly', displayFormat: 'd MMM yyyy' },
        description: 'Terisi otomatis waktu pertama kali terbit.',
      },
    },
    {
      name: 'related',
      label: 'Artikel terkait',
      type: 'relationship',
      relationTo: 'posts',
      hasMany: true,
      maxRows: 3,
      filterOptions: ({ id }) => (id ? { id: { not_equals: id } } : true),
      admin: {
        position: 'sidebar',
        description: 'Kosongkan buat otomatis ambil artikel terbaru dari kategori yang sama.',
      },
    },
  ],
}
