// The site's own source as the chunk checks read it: every file under src but its tests.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { filesUnder } from './FileReadService.js'

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
export const APP = path.join(ROOT, 'src')

// Route chunks are the page itself, so a reload is the right recovery for them.
export const ROUTES = 'src/services/routes/ViewLoaderService.js'

// Where the retry is built, and the only place `lazy` itself belongs.
export const RETRY = 'src/services/loading/LazyWithRetryService.js'

export const swept = filesUnder(APP, /\.jsx?$/)
  .filter(file => !file.includes('/__tests__/'))
  .map(file => ({
    name: path.relative(ROOT, file),
    source: readFileSync(file, 'utf8'),
  }))
