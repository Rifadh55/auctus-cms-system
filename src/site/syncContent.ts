import fs from 'node:fs/promises'
import path from 'node:path'
import type { Payload } from 'payload'
import { MEDIA_DIR } from '../mediaDir'
import { articleToHtml } from './articleHtml'

type MediaDoc = {
  filename?: string | null
  alt?: string | null
  focalX?: number | null
  focalY?: number | null
  sizes?: Record<string, { filename?: string | null } | undefined>
}

// Demo version of "publish -> website updates": write published content into the website repo,
// where the Vite dev server picks it up. In production this step triggers a site build instead.
async function syncSiteContent(payload: Payload) {
  const contentDir = process.env.SITE_CONTENT_DIR
  const mediaOut = process.env.SITE_MEDIA_DIR
  if (!contentDir || !mediaOut) {
    payload.logger.warn('SITE_CONTENT_DIR or SITE_MEDIA_DIR is not set, so the website was not updated.')
    return
  }

  const { docs } = await payload.find({
    collection: 'case-studies',
    where: { _status: { equals: 'published' } },
    sort: '_order',
    depth: 1,
    limit: 500,
  })

  await fs.mkdir(mediaOut, { recursive: true })
  const copyPhoto = async (media: unknown) => {
    const m = media as MediaDoc | null
    const file = m?.sizes?.wide?.filename || m?.filename
    if (!file) return ''
    await fs.copyFile(path.join(MEDIA_DIR, file), path.join(mediaOut, file))
    return `/cms-media/${file}`
  }

  const cases = []
  for (const d of docs) {
    const industry = d.industry as { title?: string } | number | null
    const photo = d.photo as MediaDoc | null
    cases.push({
      slug: d.slug ?? String(d.id),
      brand: d.brand,
      sector: typeof industry === 'object' && industry ? (industry.title ?? '') : '',
      year: d.year ?? '',
      engines: d.engines ?? [],
      headline: d.headline ?? '',
      metrics: (d.metrics ?? []).map((m) => ({ v: m.value, l: m.label })),
      more: (d.more ?? []).map((m) => ({ v: m.value, l: m.label })),
      story: (d.story ?? '')
        .split(/\n\s*\n/)
        .map((p) => p.trim())
        .filter(Boolean),
      photo: await copyPhoto(photo),
      // Focal point set in the CMS, used as CSS object-position on the site.
      focus: `${photo?.focalX ?? 50}% ${photo?.focalY ?? 50}%`,
    })
  }

  const posts = await buildPosts(payload, async (file) => {
    await fs.copyFile(path.join(MEDIA_DIR, file), path.join(mediaOut, file))
  }, copyPhoto)

  await fs.mkdir(contentDir, { recursive: true })
  await writeJson(path.join(contentDir, 'cases.json'), cases)
  await writeJson(path.join(contentDir, 'posts.json'), posts)
  payload.logger.info(`Website content updated: ${cases.length} case studies, ${posts.length} articles.`)
}

// Write to a temp file first so the dev server never reads a half-written file.
async function writeJson(target: string, value: unknown) {
  const tmp = `${target}.tmp`
  await fs.writeFile(tmp, JSON.stringify(value, null, 2) + '\n')
  await fs.rename(tmp, target)
}

type SitePost = {
  slug: string
  title: string
  category: string
  date: string
  publishedAt: string
  read: string
  excerpt: string
  author: string
  photo: string
  html: string
  related: string[]
}

const dateLabel = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' })

async function buildPosts(
  payload: Payload,
  copyFile: (file: string) => Promise<void>,
  copyPhoto: (media: unknown) => Promise<string>,
) {
  const { docs } = await payload.find({
    collection: 'posts',
    where: { _status: { equals: 'published' } },
    sort: '-publishedAt',
    depth: 2,
    limit: 1000,
  })

  const posts: SitePost[] = []
  for (const d of docs) {
    const { html, files, words } = articleToHtml(d.content)
    for (const f of new Set(files)) await copyFile(f)
    const category = d.category as { title?: string } | number | null
    const related = (d.related ?? [])
      .map((r) => (typeof r === 'object' && r ? r.slug : null))
      .filter((s): s is string => Boolean(s))
    posts.push({
      slug: d.slug ?? String(d.id),
      title: d.title,
      category: typeof category === 'object' && category ? (category.title ?? '') : '',
      date: d.publishedAt ? dateLabel(d.publishedAt) : '',
      publishedAt: d.publishedAt ?? '',
      // Reading time at about 200 words a minute, never below 1 minute.
      read: `${Math.max(1, Math.ceil(words / 200))} min`,
      excerpt: d.excerpt ?? '',
      author: d.author ?? '',
      photo: await copyPhoto(d.cover),
      html,
      related,
    })
  }

  // Related posts left empty in the CMS fall back to the newest posts in the same category.
  for (const p of posts) {
    const live = p.related.filter((s) => posts.some((x) => x.slug === s))
    p.related = live.length
      ? live
      : posts.filter((x) => x.slug !== p.slug && x.category === p.category).slice(0, 3).map((x) => x.slug)
  }
  return posts
}

let timer: NodeJS.Timeout | undefined
let running = false
let again = false

// Hooks run inside the save; wait a moment so the sync reads the committed data,
// and so a burst of saves (like seeding) becomes one sync.
export function scheduleSiteSync(payload: Payload) {
  clearTimeout(timer)
  timer = setTimeout(() => void run(payload), 400)
}

// Never two syncs at once: an older one finishing last would put stale content back.
async function run(payload: Payload) {
  if (running) {
    again = true
    return
  }
  running = true
  try {
    await syncSiteContent(payload)
  } catch (err) {
    payload.logger.error({ err, msg: 'Website content sync failed' })
  } finally {
    running = false
    if (again) {
      again = false
      void run(payload)
    }
  }
}
