import { sqliteAdapter } from '@payloadcms/db-sqlite'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { en } from '@payloadcms/translations/languages/en'
import { id } from '@payloadcms/translations/languages/id'
import path from 'path'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'
import sharp from 'sharp'

import { CaseStudies } from './collections/CaseStudies'
import { Categories } from './collections/Categories'
import { Posts } from './collections/Posts'
import { Industries } from './collections/Industries'
import { Leads } from './collections/Leads'
import { Media } from './collections/Media'
import { Users } from './collections/Users'
import { contactEndpoint } from './endpoints/contact'
import { siteContentEndpoint, sitePreviewEndpoint } from './endpoints/siteContent'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

const siteUrl = process.env.SITE_URL || 'http://localhost:8443'
const serverUrl = process.env.CMS_URL || 'http://localhost:3000'

export default buildConfig({
  serverURL: serverUrl,
  admin: {
    user: Users.slug,
    meta: {
      titleSuffix: ' · Auctus CMS',
      icons: [{ rel: 'icon', type: 'image/png', url: '/brand/auctus-mark.png' }],
    },
    components: {
      graphics: {
        Logo: '/components/admin/Brand#Logo',
        Icon: '/components/admin/Brand#Icon',
      },
      beforeLogin: ['/components/admin/LoginPanel#LoginPanel'],
      beforeNavLinks: ['/components/admin/NavHome#NavHome'],
      views: {
        dashboard: { Component: '/components/admin/Dashboard#Dashboard' },
      },
    },
    // Live Preview: the real website page in a panel next to the editor, updated while typing.
    livePreview: {
      collections: ['posts', 'case-studies'],
      url: ({ data, collectionConfig }) =>
        `${siteUrl}/${collectionConfig?.slug === 'posts' ? 'journal' : 'archive'}/${data?.slug || 'preview'}?preview=1`,
      breakpoints: [
        { name: 'mobile', label: 'HP', width: 390, height: 844 },
        { name: 'desktop', label: 'Laptop', width: 1440, height: 900 },
      ],
    },
    importMap: {
      baseDir: path.resolve(dirname),
    },
  },
  i18n: { supportedLanguages: { id, en }, fallbackLanguage: 'id' },
  collections: [CaseStudies, Industries, Posts, Categories, Media, Leads, Users],
  // Checks every minute for articles whose scheduled publish time has passed.
  jobs: { autoRun: [{ cron: '* * * * *', queue: 'default' }] },
  endpoints: [contactEndpoint, siteContentEndpoint, sitePreviewEndpoint],
  // The admin itself (serverUrl) must be listed too, or every save from the admin is rejected.
  cors: [serverUrl, siteUrl],
  csrf: [serverUrl, siteUrl],
  editor: lexicalEditor(),
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: sqliteAdapter({
    client: {
      url: process.env.DATABASE_URL || '',
    },
  }),
  sharp,
  plugins: [],
})
