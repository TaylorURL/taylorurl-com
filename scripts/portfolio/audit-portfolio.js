/**
 * Checks each portfolio entry against the live site: URL answers, captures exist and aren't blank,
 * live title shown. Lists orphan captures. Not in CI, since it needs the internet.
 */
import { readFile, readdir, stat } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  PORTFOLIO_PROJECTS,
  portfolioEmailPreviewSrc,
  portfolioPreviewSrc,
} from '../../src/constants/portfolio/PortfolioConstants.js'

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '../..')
const PUBLIC_DIR = resolve(ROOT, 'public')
const DEVICES = ['desktop', 'phone']

// Every folder that holds captures, with the file type in each, so removed entries leave nothing.
const CAPTURE_DIRS = [
  { dir: 'portfolio', ext: '.webp' },
  { dir: 'portfolio/email', ext: '.jpg' },
]

const REQUEST_TIMEOUT_MS = 30_000

// A blank frame has few bytes per pixel. Real pages land above 0.02 and solid fills far below, so
// the cutoff sits between, with a flat floor for tiny frames.
const MIN_BYTES_PER_PIXEL = 0.008
const MIN_CAPTURE_BYTES = 1500

// Canvas size from a WebP header (VP8, VP8L or VP8X); null for anything else.
function webpDimensions(bytes) {
  if (bytes.length < 30) return null
  const tag = String.fromCharCode(...bytes.subarray(0, 4), ...bytes.subarray(8, 12))
  if (tag !== 'RIFFWEBP') return null
  const chunk = String.fromCharCode(...bytes.subarray(12, 16))
  if (chunk === 'VP8 ') {
    return {
      width: (bytes[26] | (bytes[27] << 8)) & 0x3fff,
      height: (bytes[28] | (bytes[29] << 8)) & 0x3fff,
    }
  }
  if (chunk === 'VP8L') {
    const bits = bytes[21] | (bytes[22] << 8) | (bytes[23] << 16) | (bytes[24] << 24)
    return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 }
  }
  if (chunk === 'VP8X') {
    return {
      width: (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16)) + 1,
      height: (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16)) + 1,
    }
  }
  return null
}

function blankFrameFloor(header) {
  const dimensions = webpDimensions(header)
  if (!dimensions) return MIN_CAPTURE_BYTES
  return Math.max(
    MIN_CAPTURE_BYTES,
    Math.round(dimensions.width * dimensions.height * MIN_BYTES_PER_PIXEL)
  )
}

const readTag = (html, pattern) => html.match(pattern)?.[1]?.trim().replace(/\s+/g, ' ')

async function readLiveSite(url) {
  const response = await fetch(url, {
    redirect: 'follow',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  })
  const html = response.ok ? await response.text() : ''
  return {
    status: response.status,
    finalUrl: response.url,
    title: readTag(html, /<title[^>]*>([^<]*)<\/title>/i),
    description:
      readTag(html, /<meta[^>]+name="description"[^>]+content="([^"]*)"/i) ??
      readTag(html, /<meta[^>]+content="([^"]*)"[^>]+name="description"/i),
  }
}

async function auditEntry(project) {
  const problems = []
  let live = null

  try {
    live = await readLiveSite(project.url)
    if (live.status !== 200) problems.push(`${project.url} answered ${live.status}`)
  } catch (error) {
    problems.push(`${project.url} did not answer: ${error.message}`)
  }

  for (const device of DEVICES) {
    const path = resolve(PUBLIC_DIR, `.${portfolioPreviewSrc(project, device)}`)
    try {
      const { size } = await stat(path)
      const floor = blankFrameFloor(await readFile(path))
      if (size < floor) {
        problems.push(`${device} capture is ${size} bytes, under the ${floor} floor`)
      }
    } catch {
      problems.push(`${device} capture is missing (${portfolioPreviewSrc(project, device)})`)
    }
  }

  return { project, live, problems }
}

async function orphanedCaptures() {
  const expected = new Set(
    PORTFOLIO_PROJECTS.flatMap(project => [
      ...DEVICES.map(device => portfolioPreviewSrc(project, device)),
      portfolioEmailPreviewSrc(project),
    ])
  )
  const found = await Promise.all(
    CAPTURE_DIRS.map(async ({ dir, ext }) => {
      // A directory that has lost its last capture is gone rather than empty,
      // which is an absence of orphans rather than a reason to stop the audit.
      const present = await readdir(resolve(PUBLIC_DIR, dir)).catch(() => [])
      return present.filter(file => file.endsWith(ext)).map(file => `/${dir}/${file}`)
    })
  )
  return found.flat().filter(src => !expected.has(src))
}

async function main() {
  const registry = JSON.parse(
    await readFile(resolve(ROOT, 'scripts/portfolio/portfolio-sites.json'), 'utf8')
  )
  const results = await Promise.all(PORTFOLIO_PROJECTS.map(auditEntry))
  const orphans = await orphanedCaptures()

  for (const { project, live, problems } of results) {
    console.log(`\n${project.name} — ${project.displayUrl}`)
    if (live) {
      console.log(`  live title: ${live.title ?? '(none)'}`)
      if (live.description) console.log(`  live description: ${live.description}`)
      if (live.finalUrl.replace(/\/$/, '') !== project.url.replace(/\/$/, '')) {
        console.log(`  redirects to: ${live.finalUrl}`)
      }
    }
    console.log(`  recorded: ${project.tagline}`)
    for (const problem of problems) console.log(`  FAIL ${problem}`)
  }

  console.log('\nDeliberately absent from the portfolio:')
  for (const { domain, reason } of registry.excluded) console.log(`  ${domain} — ${reason}`)

  if (orphans.length > 0) {
    console.log('\nCaptures no entry points at:')
    for (const file of orphans) console.log(`  ${file}`)
  }

  const failed = results.filter(result => result.problems.length > 0)
  console.log(
    `\n${results.length} entries checked, ${failed.length} with problems, ${orphans.length} orphaned capture(s).`
  )
  console.log(
    'Titles and descriptions are printed rather than judged — read them against the recorded copy and rewrite any row the site has outgrown.'
  )

  if (failed.length > 0 || orphans.length > 0) process.exitCode = 1
}

await main()
