import path from 'node:path'
import { fileURLToPath } from 'node:url'

// Use MEDIA_DIR from environment when configured.
// Otherwise, use the existing local media directory.
const defaultMediaDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../media',
)

export const MEDIA_DIR = process.env.MEDIA_DIR
  ? path.resolve(process.env.MEDIA_DIR)
  : defaultMediaDir
