/**
 * Saves each reviewer's site icon to `public/images/reviews/` under a hashed name, since /images/
 * is cached for a year. `KeyMarkService.py` removes the background. Needs macOS `sips` and Pillow.
 */
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { REVIEW_MARKS } from '../../src/constants/reputation/ReviewMarkConstants.js'
import { CLIENT_REVIEW_LIST } from '../../src/constants/reputation/ReviewConstants.js'

const run = promisify(execFile)
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const MARKS = join(ROOT, 'public/images/reviews')
const MANIFEST = join(ROOT, 'src/constants/reputation/ReviewMarkConstants.js')
const KEY_MARK = join(ROOT, 'scripts/reviews/KeyMarkService.py')

// Twice the 44px the card draws, rounded up to a common icon size.
const EDGE = 96

/** Every icon a page declares, largest first. */
function declaredIcons(html, origin) {
  const links = html.match(/<link[^>]+>/gi) ?? []
  return links
    .filter(tag => /rel=["'][^"']*icon/i.test(tag))
    .map(tag => {
      const href = tag.match(/href=["']([^"']+)["']/i)?.[1]
      const declared = tag.match(/sizes=["'](\d+)x\d+["']/i)?.[1]
      if (!href) return null
      // An apple-touch-icon with no size is 180px, so it isn't ranked below a 48px favicon.
      const touch = /rel=["'][^"']*apple-touch-icon/i.test(tag)
      return { url: new URL(href, origin).href, size: Number(declared ?? (touch ? 180 : 0)) }
    })
    .filter(Boolean)
    .sort((first, second) => second.size - first.size)
}

// Saves the best icon a site serves to `out`. Largest first; a candidate counts only if it
// downloads and converts.
async function captureIcon(displayUrl, out, staged) {
  const origin = `https://${displayUrl}`
  const page = await fetch(origin, { redirect: 'follow' })
  const candidates = [
    ...declaredIcons(await page.text(), origin),
    { url: `${origin}/apple-touch-icon.png`, size: 0 },
    { url: `${origin}/favicon.ico`, size: 0 },
  ]

  for (const candidate of candidates) {
    const response = await fetch(candidate.url, { redirect: 'follow' })
    if (!response.ok) continue
    const bytes = Buffer.from(await response.arrayBuffer())
    if (!bytes.length) continue
    await writeFile(staged, bytes)
    try {
      // sips squares the result so three marks of different proportions sit on
      // one row without one of them being the tall card.
      await run('sips', [
        '-s',
        'format',
        'png',
        '-z',
        String(EDGE),
        String(EDGE),
        staged,
        '--out',
        out,
      ])
      return candidate.url
    } catch {
      continue
    }
  }
  throw new Error(`no usable icon for ${displayUrl}`)
}

/**
 * The name a mark is held under: the site it belongs to, then eight characters
 * of the hash of its bytes, so the name changes exactly when the picture does.
 */
function markName(displayUrl, bytes) {
  const site = displayUrl.replace(/[^a-z0-9]+/gi, '-')
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 8)
  return `${site}-${hash}.png`
}

/**
 * The manifest the card reads, one line per site in a fixed order, so a
 * recapture of one mark diffs as one line.
 */
function manifest(marks) {
  const lines = Object.keys(marks)
    .sort()
    .map(site => `  '${site}': '${marks[site]}',`)
  return `/**
 * Written by \`npm run capture:review-logos\`. Names end in a content hash because
 * \`/images/\` is cached immutable for a year.
 */
export const REVIEW_MARKS = {
${lines.join('\n')}
}
`
}

const wanted = process.argv.slice(2)
const targets = wanted.length
  ? CLIENT_REVIEW_LIST.filter(review => wanted.includes(review.displayUrl))
  : CLIENT_REVIEW_LIST

const marks = { ...REVIEW_MARKS }
await mkdir(MARKS, { recursive: true })
for (const review of targets) {
  const staged = join(ROOT, 'node_modules/.cache', `review-icon-${review.displayUrl}`)
  const squared = `${staged}.png`
  await mkdir(dirname(staged), { recursive: true })
  const from = await captureIcon(review.displayUrl, squared, staged)
  const { stdout: keyed } = await run('python3', [KEY_MARK, squared])
  const bytes = await readFile(squared)
  const name = markName(review.displayUrl, bytes)
  const previous = marks[review.displayUrl]
  if (previous && previous !== name) await rm(join(MARKS, previous), { force: true })
  await writeFile(join(MARKS, name), bytes)
  marks[review.displayUrl] = name
  console.log(`${review.displayUrl} <- ${from}\n  ${keyed.trim()}\n  -> ${name}`)
}
await writeFile(MANIFEST, manifest(marks))
