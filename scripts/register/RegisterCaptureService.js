/**
 * Draws the stills of the cash register in `public/images/register/` from the same model the page
 * turns. Run it after changing the model, a view, or a row of the price board:
 * npm run capture:register [-- still names]. CHROME_PATH names a Chrome it can't find.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { PRICE_BOARD } from '../../src/constants/home/PriceBoardConstants.js'
import {
  REGISTER_STILL_WIDTHS,
  REGISTER_VIEWS,
  registerStillSrc,
} from '../../src/constants/register/RegisterConstants.js'
import { openChrome, withPage } from '../portfolio/ChromeService.js'

const PUBLIC_DIR = resolve(fileURLToPath(new URL('.', import.meta.url)), '../../public')

const saleOf = ({ host, window }) => ({
  src: `/portfolio/${host.replace(/\./g, '-')}-desktop-2x.webp`,
  ...window,
})

const jobs = [
  ...PRICE_BOARD.map(row => ({ name: row.still, view: REGISTER_VIEWS.hero, sale: saleOf(row) })),
  ...['open', 'keys'].map(name => ({
    name,
    view: REGISTER_VIEWS[name],
    sale: saleOf(PRICE_BOARD[0]),
  })),
]

const only = process.argv.slice(2)
const chosen = only.length ? jobs.filter(job => only.includes(job.name)) : jobs

const server = await createServer({ logLevel: 'error' })
await server.listen()
const origin = server.resolvedUrls.local[0]
const browser = await openChrome()
try {
  await mkdir(join(PUBLIC_DIR, 'images/register'), { recursive: true })
  await withPage(browser, async page => {
    await page.send('Page.enable')
    // The site's own page, for its font.
    await page.send('Page.navigate', { url: `${origin}privacy` })
    await new Promise(done => page.on(({ method }) => method === 'Page.loadEventFired' && done()))
    for (const { name, view, sale } of chosen) {
      const stills = await page.evaluate(
        async job => {
          const { registerStill } = await import('/scripts/register/RegisterStillUtility.js')
          return registerStill(job)
        },
        { view, sale, widths: REGISTER_STILL_WIDTHS }
      )
      for (const [index, still] of stills.entries()) {
        const src = registerStillSrc(name, REGISTER_STILL_WIDTHS[index])
        await writeFile(join(PUBLIC_DIR, src), Buffer.from(still.split(',')[1], 'base64'))
        console.log(`drew ${src}`)
      }
    }
  })
} finally {
  await browser.close()
  await server.close()
}
