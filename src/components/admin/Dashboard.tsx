import type { AdminViewServerProps } from 'payload'
import Link from 'next/link'
import { hasRole } from '../../access'

const ADMIN = '/admin/collections'
const SITE_URL = process.env.SITE_URL || 'http://localhost:8443'

const rtf = new Intl.RelativeTimeFormat('id', { numeric: 'auto' })
const units: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 31_536_000],
  ['month', 2_592_000],
  ['week', 604_800],
  ['day', 86_400],
  ['hour', 3_600],
  ['minute', 60],
]
// "3 jam yang lalu", "dalam 2 hari"
function relative(iso?: string | null) {
  if (!iso) return ''
  const seconds = (new Date(iso).getTime() - Date.now()) / 1000
  for (const [unit, size] of units) {
    if (Math.abs(seconds) >= size) return rtf.format(Math.round(seconds / size), unit)
  }
  return 'baru saja'
}

const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  })

const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' })

function greeting() {
  const hour = Number(new Date().toLocaleString('en-US', { hour: 'numeric', hour12: false, timeZone: 'Asia/Jakarta' }))
  if (hour < 11) return 'Selamat pagi'
  if (hour < 15) return 'Selamat siang'
  if (hour < 19) return 'Selamat sore'
  return 'Selamat malam'
}

type Row = { href: string; title: string; meta: string; note?: string; scheduled?: boolean }

function Panel({
  title,
  count,
  alert,
  all,
  empty,
  rows,
}: {
  title: string
  count?: number
  alert?: boolean
  all?: { href: string; label: string }
  empty: string
  rows: Row[]
}) {
  return (
    <section className={`ac-panel${alert && count ? ' ac-panel--alert' : ''}`}>
      <header className="ac-panel__head">
        <h2>
          {title}
          {count ? <span className="ac-count">{count}</span> : null}
        </h2>
        {all && (
          <Link href={all.href} className="ac-link">
            {all.label}
          </Link>
        )}
      </header>
      {rows.length ? (
        <ul className="ac-rows">
          {rows.map((r) => (
            <li key={r.href + r.title}>
              <Link href={r.href} className="ac-row">
                <span className="ac-row__main">
                  <span className="ac-row__title">{r.title}</span>
                  {r.note && <span className="ac-row__note">{r.note}</span>}
                </span>
                <span className={`ac-row__meta${r.scheduled ? ' ac-row__meta--scheduled' : ''}`}>{r.meta}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="ac-empty">{empty}</p>
      )}
    </section>
  )
}

export async function Dashboard({ payload, user }: AdminViewServerProps) {
  const editor = hasRole(user, 'super-admin', 'admin')
  const name = (user as { name?: string } | null)?.name?.split(' ')[0] || ''

  const leads = await payload.find({
    collection: 'leads',
    where: { status: { equals: 'new' } },
    sort: '-createdAt',
    limit: 6,
    depth: 0,
  })

  const leadRows: Row[] = leads.docs.map((l) => ({
    href: `${ADMIN}/leads/${l.id}`,
    title: l.brand ? `${l.name} · ${l.brand}` : l.name,
    note: l.message ? l.message.slice(0, 90) : undefined,
    meta: relative(l.createdAt),
  }))

  const leadsPanel = (
    <Panel
      title="Lead baru"
      count={leads.totalDocs}
      alert
      all={{ href: `${ADMIN}/leads`, label: 'Semua lead' }}
      empty="Belum ada pesan baru dari form Contact. Lead yang sudah dihubungi tidak muncul di sini."
      rows={leadRows}
    />
  )

  if (!editor) {
    return (
      <div className="ac-dash">
        <header className="ac-dash__head">
          <div>
            <h1>
              {greeting()}
              {name ? `, ${name}` : ''}
            </h1>
            <p className="ac-dash__lede">
              {leads.totalDocs
                ? `Ada ${leads.totalDocs} lead yang belum dihubungi.`
                : 'Semua lead sudah dihubungi.'}
            </p>
          </div>
        </header>
        <div className="ac-grid ac-grid--single">{leadsPanel}</div>
      </div>
    )
  }

  const [postDrafts, caseDrafts, recent, jobs, livePosts, liveCases] = await Promise.all([
    payload.find({ collection: 'posts', draft: true, where: { _status: { equals: 'draft' } }, sort: '-updatedAt', limit: 5, depth: 0 }),
    payload.find({ collection: 'case-studies', draft: true, where: { _status: { equals: 'draft' } }, sort: '-updatedAt', limit: 5, depth: 0 }),
    payload.find({ collection: 'posts', where: { _status: { equals: 'published' } }, sort: '-publishedAt', limit: 5, depth: 0 }),
    payload.find({
      collection: 'payload-jobs',
      where: { and: [{ taskSlug: { equals: 'schedulePublish' } }, { completedAt: { exists: false } }, { hasError: { not_equals: true } }] },
      sort: 'waitUntil',
      limit: 10,
      depth: 0,
    }),
    payload.count({ collection: 'posts', where: { _status: { equals: 'published' } } }),
    payload.count({ collection: 'case-studies', where: { _status: { equals: 'published' } } }),
  ])

  const drafts: Row[] = [
    ...postDrafts.docs.map((d) => ({ href: `${ADMIN}/posts/${d.id}`, title: d.title || 'Tanpa judul', at: d.updatedAt, kind: 'Artikel' })),
    ...caseDrafts.docs.map((d) => ({ href: `${ADMIN}/case-studies/${d.id}`, title: d.brand || 'Tanpa nama', at: d.updatedAt, kind: 'Case study' })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 6)
    .map((d) => ({ href: d.href, title: d.title, note: d.kind, meta: `diubah ${relative(d.at)}` }))

  // Scheduled publishes are stored as jobs; look up the titles they point to.
  type JobInput = { type?: string; doc?: { relationTo?: string; value?: number | string } }
  const planned = jobs.docs
    .map((j) => ({ input: j.input as JobInput, at: j.waitUntil as string | undefined }))
    .filter((j) => j.input?.type === 'publish' && j.input.doc?.value && j.at)
  const scheduled: Row[] = []
  for (const j of planned) {
    const slug = j.input.doc!.relationTo as 'posts' | 'case-studies'
    const doc = await payload
      .findByID({ collection: slug, id: j.input.doc!.value!, draft: true, depth: 0 })
      .catch(() => null)
    if (!doc) continue
    scheduled.push({
      href: `${ADMIN}/${slug}/${doc.id}`,
      title: 'title' in doc ? doc.title : doc.brand,
      note: slug === 'posts' ? 'Artikel' : 'Case study',
      meta: dateTime(j.at!),
      scheduled: true,
    })
  }

  const live: Row[] = recent.docs.map((p) => ({
    href: `${ADMIN}/posts/${p.id}`,
    title: p.title,
    meta: p.publishedAt ? shortDate(p.publishedAt) : '',
  }))

  return (
    <div className="ac-dash">
      <header className="ac-dash__head">
        <div>
          <h1>
            {greeting()}
            {name ? `, ${name}` : ''}
          </h1>
          <p className="ac-dash__lede">
            Sekarang tayang di auctus.id: {livePosts.totalDocs} artikel dan {liveCases.totalDocs} case study.{' '}
            <a href={SITE_URL} target="_blank" rel="noopener noreferrer" className="ac-link">
              Buka website
            </a>
          </p>
        </div>
        <div className="ac-actions">
          <Link href={`${ADMIN}/posts/create`} className="ac-btn ac-btn--primary">
            Tulis artikel
          </Link>
          <Link href={`${ADMIN}/case-studies/create`} className="ac-btn">
            Tambah case study
          </Link>
        </div>
      </header>

      <div className="ac-grid">
        {leadsPanel}
        <Panel
          title="Belum dipublish"
          count={postDrafts.totalDocs + caseDrafts.totalDocs}
          empty="Tidak ada draft. Semua yang ditulis sudah tayang."
          rows={drafts}
        />
        <Panel
          title="Terjadwal tayang"
          count={scheduled.length}
          empty="Belum ada yang dijadwalkan. Atur tanggal lewat tombol jadwal di samping tombol Publish."
          rows={scheduled}
        />
        <Panel
          title="Baru tayang"
          all={{ href: `${ADMIN}/posts`, label: 'Semua artikel' }}
          empty="Belum ada artikel yang tayang."
          rows={live}
        />
      </div>
    </div>
  )
}
