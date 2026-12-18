import { headersWithCors, type Endpoint } from 'payload'
import { hasRole } from '../access'
import { getSiteContent, shapePreview } from '../site/siteContent'

// GET /api/site-content: every published case study and article, ready for the website.
// Public on purpose; it only contains what is already live on the site.
export const siteContentEndpoint: Endpoint = {
  path: '/site-content',
  method: 'get',
  handler: async (req) => {
    const headers = headersWithCors({ headers: new Headers({ 'Cache-Control': 'no-cache' }), req })
    try {
      return Response.json(await getSiteContent(req.payload), { headers })
    } catch (err) {
      req.payload.logger.error({ err, msg: 'Building site content failed' })
      return Response.json({ error: 'Content is not available right now.' }, { status: 500, headers })
    }
  },
}

// POST /api/site-content/preview: shapes what an editor is typing, for Live Preview on the website.
// Editors only; the data never touches the database.
export const sitePreviewEndpoint: Endpoint = {
  path: '/site-content/preview',
  method: 'post',
  handler: async (req) => {
    const headers = headersWithCors({ headers: new Headers({ 'Cache-Control': 'no-store' }), req })
    if (!hasRole(req.user, 'super-admin', 'admin')) {
      return Response.json({ error: 'Log in to the CMS as an editor to see the preview.' }, { status: 401, headers })
    }
    let body: { collection?: unknown; data?: unknown }
    try {
      body = (await req.json?.()) ?? {}
    } catch {
      return Response.json({ error: 'The preview data could not be read.' }, { status: 400, headers })
    }
    const { collection, data } = body
    if ((collection !== 'posts' && collection !== 'case-studies') || !data || typeof data !== 'object') {
      return Response.json({ error: 'Unknown preview type.' }, { status: 400, headers })
    }
    try {
      const item = await shapePreview(req.payload, collection, data as Record<string, unknown>)
      return Response.json({ item }, { headers })
    } catch (err) {
      req.payload.logger.error({ err, msg: 'Building a preview failed' })
      return Response.json({ error: 'The preview could not be built.' }, { status: 500, headers })
    }
  },
}
