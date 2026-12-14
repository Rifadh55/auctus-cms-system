import { convertLexicalToHTML, type HTMLConvertersFunction } from '@payloadcms/richtext-lexical/html'
import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'
import { youtubeId } from './youtube'

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')

// Only plain web, mail and on-site links. Anything else (javascript:, data:) is dropped.
const safeHref = (url: unknown) => {
  const u = typeof url === 'string' ? url.trim() : ''
  return /^(https?:\/\/|mailto:|\/|#)/i.test(u) ? u : ''
}


type Upload = { filename?: string | null; alt?: string | null; sizes?: Record<string, { filename?: string | null } | undefined> }

/**
 * Turns an article body into HTML for the website.
 * Returns the HTML and the media files it uses, so the caller can copy them next to the site.
 */
export function articleToHtml(content: unknown): { html: string; files: string[]; words: number } {
  const files: string[] = []
  const linkConverter = ({ node, nodesToHTML }: { node: any; nodesToHTML: any }) => {
    const href = safeHref(node.fields?.url)
    const inner = nodesToHTML({ nodes: node.children }).join('')
    if (!href) return inner
    const ext = node.fields?.newTab ? ' target="_blank" rel="noopener noreferrer"' : ''
    return `<a href="${esc(href)}"${ext}>${inner}</a>`
  }
  const converters: HTMLConvertersFunction = ({ defaultConverters }) => ({
    ...defaultConverters,
    link: linkConverter,
    autolink: linkConverter,
    upload: ({ node }: { node: any }) => {
      const doc = node.value as Upload | number | null
      if (!doc || typeof doc !== 'object') return ''
      const file = doc.sizes?.wide?.filename || doc.filename
      if (!file) return ''
      files.push(file)
      return `<figure><img src="/cms-media/${esc(file)}" alt="${esc(doc.alt ?? '')}" loading="lazy" /></figure>`
    },
    blocks: {
      youtube: ({ node }: { node: any }) => {
        const id = youtubeId(String(node.fields?.url ?? ''))
        if (!id) return ''
        return `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${esc(id)}" title="YouTube video" loading="lazy" allow="encrypted-media; picture-in-picture" allowfullscreen></iframe></div>`
      },
      callout: ({ node }: { node: any }) => `<aside class="callout">${esc(String(node.fields?.text ?? ''))}</aside>`,
    },
  })

  const data = content as SerializedEditorState
  const html = data?.root ? convertLexicalToHTML({ data, converters, disableContainer: true }) : ''
  const words = html.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length
  return { html, files, words }
}
