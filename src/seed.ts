// Demo seed: copies the current case studies and journal posts from the website's data.ts
// (as committed on the main branch) into the CMS, and creates one user per role.
// Run with: npm run seed. Safe to re-run: it skips anything that already has data.
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { getPayload, type Payload } from 'payload'
import config from './payload.config'

const WEBSITE = path.resolve(process.cwd(), '../website')
const APP = path.join(WEBSITE, 'src/app')

type Engine = 'media' | 'social' | 'store' | 'c2c'
type SeedCase = {
  slug: string
  brand: string
  sector: string
  year: string
  engines: Engine[]
  headline: string
  metrics: { v: string; l: string }[]
  more: { v: string; l: string }[]
  story: string[]
  photo: string
}
type SeedPost = { slug: string; title: string; category: string; date: string; excerpt: string; photo: string }

// data.ts imports images, so it cannot be imported here. Read the original file from git and
// evaluate just the array or object literal we need, with image imports replaced by file paths.
function readDataTs() {
  const src = execFileSync('git', ['show', 'HEAD:src/app/data.ts'], { cwd: WEBSITE, encoding: 'utf8' })
  const files = Object.fromEntries(
    [...src.matchAll(/^import (\w+) from "(\.\.\/assets\/[^"]+)";$/gm)].map((m) => [m[1], m[2]]),
  )
  const literal = <T,>(name: string, open: '[' | '{'): T => {
    // Skip the type annotation (it has its own brackets) and start at "= [" or "= {".
    const start = src.indexOf(`= ${open}`, src.indexOf(`export const ${name}`)) + 2
    const end = src.indexOf(`\n${open === '[' ? ']' : '}'};`, start) + 2
    const body = src.slice(start, end).replace(/photo: (\w+)/g, (_, v) => `photo: ${JSON.stringify(files[v] ?? '')}`)
    return new Function(`return ${body}`)() as T
  }
  return {
    cases: literal<SeedCase[]>('cases', '['),
    posts: literal<SeedPost[]>('posts', '['),
    bodies: literal<Record<string, string[]>>('postBodies', '{'),
  }
}

const paragraphs = (texts: string[]) => ({
  root: {
    type: 'root',
    format: '' as const,
    indent: 0,
    version: 1,
    direction: 'ltr' as const,
    children: texts.map((text) => ({
      type: 'paragraph',
      format: '' as const,
      indent: 0,
      version: 1,
      direction: 'ltr' as const,
      textFormat: 0,
      children: [{ type: 'text', text, format: 0, detail: 0, mode: 'normal', style: '', version: 1 }],
    })),
  },
})

async function findOrCreate(payload: Payload, collection: 'industries' | 'categories', title: string) {
  const found = await payload.find({ collection, where: { title: { equals: title } }, limit: 1 })
  if (found.docs[0]) return found.docs[0].id
  return (await payload.create({ collection, data: { title } })).id
}

const mediaCache = new Map<string, number>()
async function upload(payload: Payload, relPath: string, alt: string) {
  if (!mediaCache.has(relPath)) {
    const doc = await payload.create({ collection: 'media', data: { alt }, filePath: path.resolve(APP, relPath) })
    mediaCache.set(relPath, doc.id)
  }
  return mediaCache.get(relPath)!
}

const seed = async () => {
  const payload = await getPayload({ config })
  const password = process.env.SEED_PASSWORD
  if (!password) throw new Error('Set SEED_PASSWORD in .env first.')
  const data = readDataTs()

  const users = [
    { name: 'Demo Super Admin', email: 'superadmin@auctus.test', role: 'super-admin' as const },
    { name: 'Demo Admin', email: 'admin@auctus.test', role: 'admin' as const },
    { name: 'Demo Sales', email: 'sales@auctus.test', role: 'sales' as const },
  ]
  for (const u of users) {
    const found = await payload.find({ collection: 'users', where: { email: { equals: u.email } }, limit: 1 })
    if (!found.docs.length) await payload.create({ collection: 'users', data: { ...u, password } })
  }

  if ((await payload.count({ collection: 'case-studies' })).totalDocs === 0) {
    for (const c of data.cases) {
      await payload.create({
        collection: 'case-studies',
        data: {
          brand: c.brand,
          slug: c.slug,
          industry: await findOrCreate(payload, 'industries', c.sector || 'Other'),
          year: c.year,
          engines: c.engines,
          headline: c.headline,
          photo: await upload(payload, c.photo, c.brand),
          metrics: c.metrics.map((m) => ({ value: m.v, label: m.l })),
          more: c.more.map((m) => ({ value: m.v, label: m.l })),
          story: c.story.join('\n\n'),
          _status: 'published',
        },
      })
      payload.logger.info(`Added case study ${c.brand}`)
    }
  }

  if ((await payload.count({ collection: 'posts' })).totalDocs === 0) {
    for (const p of data.posts) {
      await payload.create({
        collection: 'posts',
        data: {
          title: p.title,
          slug: p.slug,
          excerpt: p.excerpt,
          category: await findOrCreate(payload, 'categories', p.category),
          cover: await upload(payload, p.photo, p.title),
          content: paragraphs(data.bodies[p.slug] ?? [p.excerpt]),
          // Keep the original dates; 09:00 WIB.
          publishedAt: new Date(`${p.date} 09:00 GMT+0700`).toISOString(),
          _status: 'published',
        },
      })
      payload.logger.info(`Added article ${p.title}`)
    }
  }

  // Give the website sync (scheduled by the hooks) time to finish before exiting.
  await new Promise((r) => setTimeout(r, 3000))
  process.exit(0)
}

seed().catch((err) => {
  console.error(err)
  process.exit(1)
})
