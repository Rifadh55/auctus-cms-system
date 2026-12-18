import type { CollectionConfig } from 'payload'
import { contentEditors, publishedOrEditor } from '../access'
import { invalidateSiteContent } from '../site/siteContent'
import { slugify } from '../site/slugify'

export const CaseStudies: CollectionConfig = {
  slug: 'case-studies',
  labels: { singular: 'Case study', plural: 'Our Archive' },
  orderable: true,
  admin: {
    useAsTitle: 'brand',
    defaultColumns: ['brand', 'engines', 'year', 'onHome', '_status'],
    group: 'Konten',
  },
  versions: { drafts: true, maxPerDoc: 50 },
  access: {
    read: publishedOrEditor,
    create: contentEditors,
    update: contentEditors,
    delete: contentEditors,
  },
  hooks: {
    afterChange: [() => invalidateSiteContent()],
    afterDelete: [() => invalidateSiteContent()],
  },
  fields: [
    {
      name: 'onHome',
      label: 'Tampil di carousel Home',
      type: 'checkbox',
      defaultValue: true,
      admin: {
        position: 'sidebar',
        description: 'Matikan kalau case study ini cukup ada di halaman Archive saja. Urutan carousel ikut urutan di daftar Our Archive.',
      },
    },
    { name: 'brand', label: 'Nama brand', type: 'text', required: true },
    {
      name: 'slug',
      label: 'Alamat halaman',
      type: 'text',
      unique: true,
      index: true,
      admin: {
        position: 'sidebar',
        description: 'Otomatis dari nama brand. Contoh: /archive/mk-skin',
      },
      hooks: {
        beforeValidate: [({ value, data }) => (value ? slugify(value) : slugify(data?.brand ?? ''))],
      },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'industry',
          label: 'Industri',
          type: 'relationship',
          relationTo: 'industries',
          required: true,
          admin: { description: 'Belum ada di daftar? Klik + buat nambah industri baru.' },
        },
        // PRD wants this required, but five existing case studies have no year yet.
        // Make it required once those are filled in.
        { name: 'year', label: 'Tahun', type: 'text', admin: { placeholder: '2026' } },
      ],
    },
    {
      name: 'photo',
      label: 'Foto utama',
      type: 'upload',
      relationTo: 'media',
      required: true,
      admin: { description: 'Foto di kartu Archive, carousel Home, dan halaman detail. Disarankan 1600 × 1200 px. Atur titik fokus setelah upload.' },
    },
    {
      name: 'engines',
      label: 'Layanan yang dipakai',
      type: 'select',
      hasMany: true,
      required: true,
      options: [
        { label: 'Democratized Media', value: 'media' },
        { label: 'Social Commerce', value: 'social' },
        { label: 'Official Store', value: 'store' },
        { label: 'C2C Business', value: 'c2c' },
      ],
      admin: { description: 'Yang dipilih pertama jadi label di pojok kartu carousel Home.' },
    },
    {
      name: 'headline',
      label: 'Kalimat ringkas',
      type: 'text',
      required: true,
      admin: { description: 'Satu kalimat di bawah nama brand.' },
    },
    {
      name: 'metrics',
      label: 'Angka hasil',
      type: 'array',
      required: true,
      minRows: 1,
      maxRows: 4,
      labels: { singular: 'Angka', plural: 'Angka hasil' },
      admin: { description: 'Tampil di kartu Archive dan carousel Home. Paling pas 3 angka (maksimal 4).' },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'value', label: 'Angka', type: 'text', required: true, admin: { placeholder: '+101%' } },
            { name: 'label', label: 'Keterangan', type: 'text', required: true, admin: { placeholder: 'Avg. GMV uplift' } },
          ],
        },
      ],
    },
    {
      name: 'story',
      label: 'The Story',
      type: 'textarea',
      admin: { description: 'Cerita project di halaman detail. Pisahkan paragraf dengan baris kosong.' },
    },
    {
      name: 'more',
      label: 'Angka tambahan (halaman detail)',
      type: 'array',
      maxRows: 6,
      labels: { singular: 'Angka', plural: 'Angka tambahan' },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'value', label: 'Angka', type: 'text', required: true },
            { name: 'label', label: 'Keterangan', type: 'text', required: true },
          ],
        },
      ],
    },
  ],
}
