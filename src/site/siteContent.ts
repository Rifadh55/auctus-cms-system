import type { Payload } from 'payload'
import type { CaseStudy, Post } from '../payload-types'
import { articleToHtml } from './articleHtml'

type MediaDoc = {
  filename?: string | null
  focalX?: number | null
  focalY?: number | null
  sizes?: Record<string, { filename?: string | null } | undefined>
}

export type SiteCase = {
  slug: string
  brand: string
  sector: string
  year: string
  engines: string[]
  headline: string
  metrics: { v: string; l: string }[]
  more: { v: string; l: string }[]
  story: string[]
  photo: string
  focus: string
  onHome: boolean
}

export type SitePost = {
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

export type SiteContent = { cases: SiteCase[]; posts: SitePost[] }

// Full URL of an uploaded file, served by the CMS itself.
export const mediaUrl = (file: string) =>
  `${process.env.CMS_URL || 'http://localhost:3000'}/api/media/file/${encodeURIComponent(file)}`

const photoUrl = (media: unknown) => {
  const m = media as MediaDoc | null
  const file = m?.sizes?.wide?.filename || m?.filename
  return file ? mediaUrl(file) : ''
}

const dateLabel = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' })

// One case study in the website's shape. Expects industry and photo populated (depth 1).
function shapeCase(d: Partial<CaseStudy>): SiteCase {
  const industry = d.industry as { title?: string } | number | null | undefined
  const photo = d.photo as MediaDoc | null | undefined
  return {
    slug: d.slug || String(d.id ?? ''),
    brand: d.brand ?? '',
    sector: typeof industry === 'object' && industry ? (industry.title ?? '') : '',
    year: d.year ?? '',
    engines: d.engines ?? [],
    headline: d.headline ?? '',
    metrics: (d.metrics ?? []).map((m) => ({ v: m.value ?? '', l: m.label ?? '' })),
    more: (d.more ?? []).map((m) => ({ v: m.value ?? '', l: m.label ?? '' })),
    story: (d.story ?? '')
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean),
    photo: photoUrl(photo),
    // Focal point set in the CMS, used as CSS object-position on the site.
    focus: `${photo?.focalX ?? 50}% ${photo?.focalY ?? 50}%`,
    // Case studies saved before this option existed have no value; they stay on Home.
    onHome: d.onHome !== false,
  }
}

// One article in the website's shape. Expects category, cover, related and body uploads populated.
function shapePost(d: Partial<Post>): SitePost {
  const { html, words } = articleToHtml(d.content)
  const category = d.category as { title?: string } | number | null | undefined
  return {
    slug: d.slug || String(d.id ?? ''),
    title: d.title ?? '',
    category: typeof category === 'object' && category ? (category.title ?? '') : '',
    date: d.publishedAt ? dateLabel(d.publishedAt) : '',
    publishedAt: d.publishedAt ?? '',
    // Reading time at about 200 words a minute, never below 1 minute.
    read: `${Math.max(1, Math.ceil(words / 200))} min`,
    excerpt: d.excerpt ?? '',
    author: d.author ?? '',
    photo: photoUrl(d.cover),
    html,
    related: (d.related ?? [])
      .map((r) => (typeof r === 'object' && r ? r.slug : null))
      .filter((s): s is string => Boolean(s)),
  }
}

async function buildCases(payload: Payload): Promise<SiteCase[]> {
  const { docs } = await payload.find({
    collection: 'case-studies',
    where: { _status: { equals: 'published' } },
    sort: '_order',
    depth: 1,
    limit: 500,
  })
  return docs.map(shapeCase)
}

async function buildPosts(payload: Payload): Promise<SitePost[]> {
  const { docs } = await payload.find({
    collection: 'posts',
    where: { _status: { equals: 'published' } },
    sort: '-publishedAt',
    depth: 2,
    limit: 1000,
  })
  const posts = docs.map(shapePost)

  // Related posts left empty in the CMS fall back to the newest posts in the same category.
  for (const p of posts) {
    const live = p.related.filter((s) => posts.some((x) => x.slug === s))
    p.related = live.length
      ? live
      : posts.filter((x) => x.slug !== p.slug && x.category === p.category).slice(0, 3).map((x) => x.slug)
  }
  return posts
}

type Id = number | string
const idOf = (v: unknown): Id | null =>
  typeof v === 'number' || typeof v === 'string' ? v : v && typeof v === 'object' && 'id' in v ? (v.id as Id) : null

/**
 * Shapes unsaved editor data for Live Preview. The admin sends relationships as bare IDs,
 * so they are looked up here (drafts included) before shaping.
 */
export async function shapePreview(
  payload: Payload,
  collection: 'posts' | 'case-studies',
  data: Record<string, unknown>,
): Promise<SiteCase | SitePost> {
  const find = async (slug: 'media' | 'categories' | 'industries' | 'posts', v: unknown) => {
    const id = idOf(v)
    if (id === null || id === '') return null
    return payload.findByID({ collection: slug, id, depth: 0, draft: true, disableErrors: true })
  }

  if (collection === 'case-studies') {
    return shapeCase({
      ...(data as Partial<CaseStudy>),
      industry: ((await find('industries', data.industry)) ?? undefined) as CaseStudy['industry'],
      photo: ((await find('media', data.photo)) ?? undefined) as CaseStudy['photo'],
    })
  }

  // Uploads inside the article body also arrive as IDs.
  const fillUploads = async (node: unknown): Promise<void> => {
    if (!node || typeof node !== 'object') return
    const n = node as { type?: string; value?: unknown; relationTo?: string; children?: unknown[]; root?: unknown }
    if (n.type === 'upload' && n.relationTo === 'media' && typeof n.value !== 'object') {
      n.value = await find('media', n.value)
    }
    for (const child of n.children ?? []) await fillUploads(child)
    if (n.root) await fillUploads(n.root)
  }
  const content = data.content ? structuredClone(data.content) : null
  await fillUploads(content)

  const related = Array.isArray(data.related) ? data.related : []
  return shapePost({
    ...(data as Partial<Post>),
    content: content as Post['content'],
    category: ((await find('categories', data.category)) ?? undefined) as Post['category'],
    cover: ((await find('media', data.cover)) ?? undefined) as Post['cover'],
    related: (await Promise.all(related.map((r) => find('posts', r)))).filter(Boolean) as Post[],
  })
}

let cached: Promise<SiteContent> | undefined

// Published content in the shape the website uses. Built once and reused until something changes,
// so visitors don't each trigger the database queries and HTML conversion.
// shortcut: the cache lives in this process; with more than one CMS process, each keeps its own copy.
export function getSiteContent(payload: Payload): Promise<SiteContent> {
  cached ??= Promise.all([buildCases(payload), buildPosts(payload)])
    .then(([cases, posts]) => ({ cases, posts }))
    .catch((err) => {
      cached = undefined
      throw err
    })
  return cached
}

// Called from the collection hooks on every save or delete.
export function invalidateSiteContent() {
  cached = undefined
  // Hooks run before the save is committed. A request in that moment could cache the old data,
  // so drop the cache once more shortly after.
  setTimeout(() => {
    cached = undefined
  }, 1000)
}
