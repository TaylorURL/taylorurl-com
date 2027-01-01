/**
 * Re-captures the portfolio images in `public/portfolio/` from the live sites, as WebP: desktop,
 * the same desktop view at twice the width, and phone. Run: npm run capture:portfolio
 * [-- display URLs].
 *
 * A picture is written only when it is sure: the page answered, loaded whole, came to rest and
 * still holds most of what the last picture held. Otherwise the old file stays and the log says
 * why. To accept a picture it calls mostly gone, delete the old file and run it for that site.
 *
 * It drives an installed Chrome over its debugging port; CHROME_PATH names one it can't find.
 * Visits are read-only: anything but a GET, and every analytics tag, is refused.
 */
import { execFile } from 'node:child_process'
import { appendFile, mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { PORTFOLIO_PROJECTS } from '../../src/constants/portfolio/PortfolioConstants.js'
import { portfolioPreviewSrc } from '../../src/utils/portfolio/PortfolioUtility.js'
import { wait } from '../../lib/utils/time/WaitUtility.js'
import { openChrome } from './ChromeService.js'
import { photograph } from './PhotographService.js'
import { readTogether } from './PictureReadingService.js'

const run = promisify(execFile)

const PUBLIC_DIR = resolve(fileURLToPath(new URL('.', import.meta.url)), '../../public')

// Every view is drawn at `scale` and each file is resized from that one picture, so a site's 1x
// and 2x files always show the same moment.
const DEVICES = {
  desktop: {
    width: 1200,
    height: 750,
    scale: 2,
    mobile: false,
    files: [
      { suffix: 'desktop', width: 1200, height: 750, quality: 82 },
      { suffix: 'desktop-2x', width: 2400, height: 1500, quality: 60 },
      { suffix: 'desktop-small', width: 800, height: 500, quality: 76 },
    ],
  },
  phone: {
    width: 375,
    height: 812,
    scale: 3,
    mobile: true,
    files: [{ suffix: 'phone', width: 375, height: 812, quality: 82 }],
  },
}

const ATTEMPTS = 2
const RETRY_DELAY_MS = 8000

// The share of the picture that has to differ before a committed file is replaced. Less than this
// is the noise between two renders of an unchanged page.
const MOVED_SHARE = 0.004

// A new picture with less than this share of the old one's hard edges has lost most of the page.
const KEPT_DETAIL = 1 / 3

async function capture(browser, project, name) {
  const device = DEVICES[name]
  const bytes = await photograph(browser, project, device)
  const folder = await mkdtemp(join(tmpdir(), 'portfolio-shot-'))
  const written = []
  try {
    const source = join(folder, 'shot.png')
    await writeFile(source, bytes)
    // The first file decides for the others: a 2x file is replaced only along with its 1x.
    let isMoved = true
    for (const { suffix, width, height, quality } of device.files) {
      const output = join(PUBLIC_DIR, portfolioPreviewSrc(project, suffix))
      const fresh = join(folder, `${suffix}.webp`)
      const size = ['-resize', String(width), String(height)]
      await run('cwebp', ['-q', String(quality), '-m', '6', ...size, source, '-o', fresh])
      const committed = await readFile(output).catch(() => null)
      if (committed && suffix === name) {
        const [before, after] = await readTogether(browser, [committed, await readFile(fresh)])
        if (after.detail < before.detail * KEPT_DETAIL) throw new Error('most of the page is gone')
        isMoved = after.moved > MOVED_SHARE
      }
      if (committed && !isMoved) continue
      await writeFile(`${output}.new`, await readFile(fresh))
      await rename(`${output}.new`, output)
      written.push(suffix)
    }
  } finally {
    await rm(folder, { recursive: true, force: true })
  }
  return written
}

/** Every try gets a Chrome of its own, so one that dies takes nothing else with it. */
async function captureWithRetries(project, name) {
  for (let attempt = 1; ; attempt++) {
    let browser = null
    try {
      browser = await openChrome()
      return await capture(browser, project, name)
    } catch (error) {
      if (attempt === ATTEMPTS) throw error
    } finally {
      await browser?.close()
    }
    await wait(RETRY_DELAY_MS)
  }
}

/** The day a picture was last committed, so one that is never refreshed shows in the log. */
async function dateOf(project, name) {
  const file = join(PUBLIC_DIR, portfolioPreviewSrc(project, name))
  try {
    const { stdout } = await run('git', ['log', '-1', '--format=%cs', '--', file], {
      cwd: PUBLIC_DIR,
    })
    return stdout.trim() || 'never committed'
  } catch {
    return 'date unknown'
  }
}

async function main() {
  try {
    await run('cwebp', ['-version'])
  } catch {
    throw new Error('cwebp not found on PATH — install it with `brew install webp`.')
  }

  await mkdir(join(PUBLIC_DIR, 'portfolio'), { recursive: true })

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

  const kept = []
  for (const project of selected) {
    for (const name of Object.keys(DEVICES)) {
      const label = `${project.displayUrl} (${name})`
      try {
        const written = await captureWithRetries(project, name)
        console.log(`${label}: ${written.length ? `wrote ${written.join(', ')}` : 'unchanged'}`)
      } catch (error) {
        kept.push(`${label}, picture of ${await dateOf(project, name)}: ${error.message}`)
        console.log(`${label}: kept the old file`)
      }
    }
  }

  if (kept.length > 0) {
    console.log(`\nKept the old file for ${kept.length} view(s):`)
    for (const line of kept) console.log(`  ${line}`)
    await writeSummary(kept)
  }
  // A kept picture is a preview that may no longer match its live site, so the run goes red
  // for Job Watch to ticket. The workflow still lands the views that did answer.
  if (kept.length > 0) process.exitCode = 1
}

/** The kept views on the run's summary page, where a ticket for the red run points. */
async function writeSummary(kept) {
  const summary = process.env.GITHUB_STEP_SUMMARY
  if (!summary) return
  const lines = [
    `### Kept the old picture for ${kept.length} view(s)`,
    '',
    ...kept.map(line => `- ${line}`),
    '',
  ]
  await appendFile(summary, lines.join('\n'))
}

await main()
