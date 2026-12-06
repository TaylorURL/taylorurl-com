/**
 * Re-captures the portfolio images in `public/portfolio/` through thum.io, desktop and phone, as
 * WebP. Run: npm run capture:portfolio [-- display URLs]. A cache-buster forces fresh renders.
 */
import { execFile } from 'node:child_process'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import {
  PORTFOLIO_PROJECTS,
  portfolioEmailPreviewSrc,
  portfolioPreviewSrc,
  portfolioScreenshotServiceUrl,
} from '../../src/constants/portfolio/PortfolioConstants.js'
import { wait } from '../../lib/utils/time/WaitUtility.js'

const run = promisify(execFile)

const PUBLIC_DIR = resolve(fileURLToPath(new URL('.', import.meta.url)), '../../public')
const DEVICES = ['desktop', 'phone']

// thum.io answers with a spinner GIF while a render is still queued, so each
// capture polls until the real image arrives.
const POLL_ATTEMPTS = 12
const POLL_DELAY_MS = 8000

// A shot taken before paint comes back near-blank and only a few KB; it is retried with a fresh
// cache-buster, since thum.io would serve the same blank again.
const MIN_IMAGE_BYTES = 10_000
const RENDER_ATTEMPTS = 3

// thum.io sits behind a proxy that answers 502 or 503 for a second while a render worker is
// recycling, and it rate-limits a burst. One of those used to abandon every attempt left and fail
// the whole run on an otherwise healthy site, so they are retried on the same footing as a spinner.
// A 4xx other than 408 or 429 is the request itself being wrong and is not worth repeating.
const isTransientStatus = status => status >= 500 || status === 408 || status === 429

const RUN_STAMP = Date.now()

// thum.io's desktop render is taller than the page's 16:10 frame, so it is cropped at encode time.
const DESKTOP_STAGE_RATIO = 10 / 16

// Twice the 542px the email draws it at, for retina screens.
const EMAIL_JPEG_WIDTH = 1084
const EMAIL_JPEG_QUALITY = 62

const isSpinnerGif = bytes =>
  bytes.length >= 4 &&
  bytes[0] === 0x47 &&
  bytes[1] === 0x49 &&
  bytes[2] === 0x46 &&
  bytes[3] === 0x38

// Width and height from a PNG's IHDR chunk, which sits at a fixed offset
// after the 8-byte signature. Returns null for any other format.
function pngDimensions(bytes) {
  if (bytes.length < 24 || bytes[0] !== 0x89 || bytes[1] !== 0x50) return null
  const view = new DataView(bytes.buffer, bytes.byteOffset)
  return { width: view.getUint32(16), height: view.getUint32(20) }
}

async function fetchScreenshot(project, device) {
  let lastTransient = null
  for (let render = 0; render < RENDER_ATTEMPTS; render++) {
    const url = `${portfolioScreenshotServiceUrl(project, device)}?_capture=${RUN_STAMP}-${render}`
    for (let poll = 0; poll < POLL_ATTEMPTS; poll++) {
      let response
      try {
        response = await fetch(url)
      } catch (error) {
        lastTransient = error.message
        await wait(POLL_DELAY_MS)
        continue
      }
      if (!response.ok) {
        if (!isTransientStatus(response.status)) {
          throw new Error(`thum.io responded ${response.status}`)
        }
        lastTransient = `thum.io responded ${response.status}`
        await wait(POLL_DELAY_MS)
        continue
      }
      const bytes = new Uint8Array(await response.arrayBuffer())
      if (isSpinnerGif(bytes)) {
        await wait(POLL_DELAY_MS)
        continue
      }
      if (bytes.length >= MIN_IMAGE_BYTES) return bytes
      break
    }
  }
  throw new Error(
    lastTransient === null
      ? 'no usable render — every attempt was a spinner or a near-blank frame'
      : `no usable render — the last attempt failed with: ${lastTransient}`
  )
}

async function capture(project, device) {
  const bytes = await fetchScreenshot(project, device)
  const tempPath = join(tmpdir(), `portfolio-capture-${project.displayUrl}-${device}`)
  const outputPath = join(PUBLIC_DIR, portfolioPreviewSrc(project, device))

  const cwebpArgs = ['-q', '82', '-m', '6']
  let crop = null
  if (device === 'desktop') {
    const dimensions = pngDimensions(bytes)
    if (dimensions) {
      const cropHeight = Math.min(
        dimensions.height,
        Math.round(dimensions.width * DESKTOP_STAGE_RATIO)
      )
      crop = { width: dimensions.width, height: cropHeight }
      cwebpArgs.push('-crop', '0', '0', String(dimensions.width), String(cropHeight))
    }
  }

  try {
    await writeFile(tempPath, bytes)
    await run('cwebp', [...cwebpArgs, tempPath, '-o', outputPath])
    if (device === 'desktop') await captureForEmail(project, tempPath, crop)
  } finally {
    await rm(tempPath, { force: true })
  }
}

// The desktop capture as a JPEG for outreach email, made from the same bytes as the WebP. Needs
// macOS `sips`; without it the JPEG is left as is with a warning.
async function captureForEmail(project, sourcePath, crop) {
  const outputPath = join(PUBLIC_DIR, portfolioEmailPreviewSrc(project))
  const arguments_ = ['-s', 'format', 'jpeg', '-s', 'formatOptions', String(EMAIL_JPEG_QUALITY)]
  if (crop) arguments_.push('-c', String(crop.height), String(crop.width))
  arguments_.push('-Z', String(EMAIL_JPEG_WIDTH), sourcePath, '--out', outputPath)

  try {
    await run('sips', arguments_)
  } catch {
    console.warn(`  email JPEG not written for ${project.displayUrl} — sips is unavailable`)
  }
}

async function main() {
  try {
    await run('cwebp', ['-version'])
  } catch {
    throw new Error('cwebp not found on PATH — install it with `brew install webp`.')
  }

  await mkdir(join(PUBLIC_DIR, 'portfolio'), { recursive: true })
  await mkdir(join(PUBLIC_DIR, 'portfolio', 'email'), { recursive: true })

  const requested = new Set(process.argv.slice(2))
  const selected = PORTFOLIO_PROJECTS.filter(
    project => requested.size === 0 || requested.has(project.displayUrl)
  )
  const unknown = [...requested].filter(
    name => !PORTFOLIO_PROJECTS.some(project => project.displayUrl === name)
  )
  if (unknown.length > 0) {
    throw new Error(`no portfolio entry for: ${unknown.join(', ')}`)
  }

  const jobs = []
  for (const project of selected) {
    for (const device of DEVICES) {
      const label = `${project.displayUrl} (${device})`
      jobs.push(
        capture(project, device).then(
          () => {
            console.log(`captured ${label}`)
            return null
          },
          error => `${label}: ${error.message}`
        )
      )
    }
  }

  const failures = (await Promise.all(jobs)).filter(Boolean)
  if (failures.length > 0) {
    console.error(`\n${failures.length} capture(s) failed:`)
    for (const failure of failures) console.error(`  ${failure}`)
    process.exitCode = 1
  }
}

await main()
