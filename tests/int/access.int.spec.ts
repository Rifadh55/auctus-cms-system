import type { SiteCase } from '@/site/siteContent'
import os from 'node:os'
import path from 'node:path'
import fs from 'node:fs'
import { describe, it, beforeAll, expect } from 'vitest'
import type { Payload, PayloadRequest } from 'payload'

// Runs against a throwaway database, never the demo data.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'auctus-cms-test-'))
process.env.DATABASE_URL = `file:${path.join(tmp, 'test.db')}`

let payload: Payload
const users: Record<'admin' | 'sales', any> = {} as any

const contactRequest = (body: unknown, ip = '203.0.113.7') =>
  ({
    payload,
    headers: new Headers({ 'x-forwarded-for': `1.2.3.4, ${ip}` }),
    json: async () => body,
  }) as unknown as PayloadRequest

const validLead = { name: 'Test', brand: 'Brand', email: 'a@example.com', message: 'Hi', consent: true }

describe('roles and the contact form', () => {
  beforeAll(async () => {
    const { getPayload } = await import('payload')
    const { default: config } = await import('@/payload.config')
    payload = await getPayload({ config: await config })
    for (const role of ['admin', 'sales'] as const) {
      users[role] = await payload.create({
        collection: 'users',
        data: { name: role, email: `${role}@test.local`, password: 'test-only-password', role },
      })
    }
  }, 60_000)

  it('the public cannot read leads', async () => {
    await expect(payload.find({ collection: 'leads', overrideAccess: false })).rejects.toThrow()
  })

  it('sales can read leads but cannot create content', async () => {
    await expect(payload.find({ collection: 'leads', overrideAccess: false, user: users.sales })).resolves.toBeDefined()
    await expect(
      payload.create({ collection: 'industries', data: { title: 'X' }, overrideAccess: false, user: users.sales }),
    ).rejects.toThrow()
  })

  it('a user cannot give themself another role', async () => {
    const updated = await payload.update({
      collection: 'users',
      id: users.sales.id,
      data: { role: 'super-admin' },
      overrideAccess: false,
      user: users.sales,
    })
    expect(updated.role).toBe('sales')
  })

  it('the contact form rejects bad input and saves good input', async () => {
    const { contactEndpoint } = await import('@/endpoints/contact')
    const bad = await contactEndpoint.handler(contactRequest({ ...validLead, email: 'nope', consent: false }))
    expect(bad.status).toBe(400)
    const body = await bad.json()
    expect(Object.keys(body.errors)).toEqual(['email', 'consent'])

    const good = await contactEndpoint.handler(contactRequest(validLead))
    expect(good.status).toBe(201)
    const { docs } = await payload.find({ collection: 'leads' })
    expect(docs[0]).toMatchObject({ email: 'a@example.com', status: 'new' })
  })

  it('sales cannot rewrite what a visitor sent', async () => {
    const { docs } = await payload.find({ collection: 'leads' })
    const updated = await payload.update({
      collection: 'leads',
      id: docs[0].id,
      data: { email: 'changed@example.com', status: 'contacted' },
      overrideAccess: false,
      user: users.sales,
    })
    expect(updated.email).toBe('a@example.com')
    expect(updated.status).toBe('contacted')
  })

  it('rate limit uses the proxy-added address, not the one the visitor wrote', async () => {
    const { contactEndpoint, clientIp } = await import('@/endpoints/contact')
    expect(clientIp(new Headers({ 'x-forwarded-for': 'spoofed, 198.51.100.1' }))).toBe('198.51.100.1')
    const statuses = []
    for (let i = 0; i < 6; i++) {
      // A different spoofed first entry each time must not reset the limit.
      const req = contactRequest(validLead, '198.51.100.9')
      ;(req.headers as Headers).set('x-forwarded-for', `fake-${i}, 198.51.100.9`)
      statuses.push((await contactEndpoint.handler(req)).status)
    }
    expect(statuses).toEqual([201, 201, 201, 201, 201, 429])
  })

  it('site content shows published work only, and picks up changes right away', async () => {
    const { siteContentEndpoint } = await import('@/endpoints/siteContent')
    const read = async () => (await siteContentEndpoint.handler({ payload, headers: new Headers() } as any)).json()

    const category = await payload.create({ collection: 'categories', data: { title: 'Insights' } })
    // Straight into the database: the upload step itself is not what this test is about.
    const cover = await payload.db.create({ collection: 'media', data: { alt: 'cover', filename: 'cover.png' } })
    const content = {
      root: {
        type: 'root', version: 1, format: '', indent: 0, direction: null,
        children: [{ type: 'paragraph', version: 1, format: '', indent: 0, direction: null, textFormat: 0, textStyle: '',
          children: [{ type: 'text', version: 1, text: 'Hello', format: 0, detail: 0, mode: 'normal', style: '' }] }],
      },
    } as any
    const base = { category: category.id, cover: cover.id, excerpt: 'x', content }
    const live = await payload.create({ collection: 'posts', data: { ...base, title: 'Live', _status: 'published' }, draft: false })
    await payload.create({ collection: 'posts', data: { ...base, title: 'Secret', _status: 'draft' }, draft: true })

    let body = await read()
    expect(body.posts.map((p: any) => p.title)).toEqual(['Live'])
    expect(body.posts[0].photo).toMatch(/^https?:\/\/.+\/api\/media\/file\//)
    expect(JSON.stringify(body)).not.toContain('a@example.com') // no leads

    // A draft edit of a live post stays hidden; publishing it shows up on the next request.
    await payload.update({ collection: 'posts', id: live.id, data: { title: 'Draft edit' }, draft: true })
    body = await read()
    expect(body.posts[0].title).toBe('Live')
    await payload.update({ collection: 'posts', id: live.id, data: { title: 'Live v2', _status: 'published' }, draft: false })
    body = await read()
    expect(body.posts[0].title).toBe('Live v2')
  })

  it('live preview is for editors only and fills in IDs from the editor', async () => {
    const { sitePreviewEndpoint } = await import('@/endpoints/siteContent')
    const call = (user: unknown, body: unknown) =>
      sitePreviewEndpoint.handler({ payload, user, headers: new Headers(), json: async () => body } as any)

    expect((await call(users.sales, { collection: 'posts', data: {} })).status).toBe(401)
    expect((await call(users.admin, { collection: 'leads', data: {} })).status).toBe(400)

    const category = await payload.create({ collection: 'categories', data: { title: 'Playbooks' } })
    const res = await call(users.admin, {
      collection: 'posts',
      data: { title: 'Typing <b>now</b>', category: category.id, content: null },
    })
    expect(res.status).toBe(200)
    const { item } = await res.json()
    expect(item).toMatchObject({ title: 'Typing <b>now</b>', category: 'Playbooks', html: '' })
  })

  it('a case study stays on the Home carousel unless an editor turns it off', async () => {
    const { shapePreview } = await import('@/site/siteContent')
    const shape = async (data: object) =>
      (await shapePreview(payload, 'case-studies', { brand: 'X', ...data })) as SiteCase
    // Saved before the option existed: no value, so it stays on Home.
    expect((await shape({})).onHome).toBe(true)
    expect((await shape({ onHome: false })).onHome).toBe(false)
  })
})
