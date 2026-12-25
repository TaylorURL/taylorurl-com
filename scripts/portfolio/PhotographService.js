import { wait } from '../../lib/utils/time/WaitUtility.js'
import { withPage } from './ChromeService.js'
import {
  findFault,
  findStrip,
  fixRandom,
  hidePopups,
  holdVideos,
  isAnyCut,
  markWhole,
} from './PageScriptUtility.js'
import { readTogether } from './PictureReadingService.js'

const PHONE_AGENT =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'

const ANALYTICS = [
  '*googletagmanager.com*',
  '*google-analytics.com*',
  '*doubleclick.net*',
  '*connect.facebook.net*',
  '*facebook.com/tr*',
  '*clarity.ms*',
  '*hotjar.com*',
  '*/_vercel/insights/*',
  '*/_vercel/speed-insights/*',
]

const LOAD_TIMEOUT_MS = 45_000

// Late popups and entrance animations are over by the first figure. The page then has to hold
// still for the second within the third: a hero that changes slides or words never does, and one
// caught between two of them looks like a page with its headline missing.
const SETTLE_MS = 10_000
const REST_MS = 12_000
const WATCH_MS = 30_000
const MIN_LOOKS = 8

// A view that is one flat colour is a page that never painted.
const MIN_IMAGE_BYTES = 40_000

// Looks this close show a page at rest.
const STILL_SHARE = 0.002

// A site's desktop layout holds down to this width.
const MIN_DESKTOP_WIDTH = 1024
// Tells which parts belong whole in the picture: at the width it is taken, some are already cut.
const ROOMY_WIDTH = 1280
const WIDTH_STEP = 12

/** Loads a site in one device's view and returns the settled picture as PNG bytes. */
export function photograph(browser, project, device) {
  return withPage(browser, async page => {
    let status = null
    let loaded = () => {}
    const load = new Promise(done => (loaded = () => done(true)))
    const urls = new Map()
    const failedStyles = []
    const failedImages = []
    const fail = (type, url) => {
      if (type === 'Stylesheet') failedStyles.push(url)
      if (type === 'Image') failedImages.push(url)
    }
    page.on(({ method, params }) => {
      if (method === 'Page.loadEventFired') loaded()
      if (method === 'Network.responseReceived' && params.type === 'Document') {
        status ??= params.response.status
      }
      if (method === 'Network.requestWillBeSent') urls.set(params.requestId, params.request.url)
      if (method === 'Network.responseReceived' && params.response.status >= 400) {
        fail(params.type, params.response.url)
      }
      // A request the page gave up on, or this script refused, is not the site failing.
      if (method === 'Network.loadingFailed' && !params.canceled && !params.blockedReason) {
        fail(params.type, urls.get(params.requestId))
      }
      if (method === 'Fetch.requestPaused') {
        const isRead = ['GET', 'HEAD', 'OPTIONS'].includes(params.request.method)
        page
          .send(isRead ? 'Fetch.continueRequest' : 'Fetch.failRequest', {
            requestId: params.requestId,
            ...(isRead ? {} : { errorReason: 'BlockedByClient' }),
          })
          .catch(() => {})
      }
    })

    const { userAgent } = await browser.send('Browser.getVersion')
    await page.send('Page.enable')
    await page.send('Network.enable')
    await page.send('Network.setBlockedURLs', { urls: ANALYTICS })
    await page.send('Fetch.enable')
    await page.send('Emulation.setUserAgentOverride', {
      userAgent: device.mobile ? PHONE_AGENT : userAgent.replace('Headless', ''),
      acceptLanguage: 'en-US',
    })
    const setView = (width, height) =>
      page.send('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: (device.width * device.scale) / width,
        mobile: device.mobile,
      })
    await setView(device.width, device.height)
    await page.send('Emulation.setTouchEmulationEnabled', { enabled: device.mobile })
    await page.send('Emulation.setScrollbarsHidden', { hidden: true })
    // Asks each site for its still version, so no headline is caught halfway through a change.
    await page.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    })
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `(${fixRandom})()` })

    const { errorText } = await page.send('Page.navigate', { url: project.url })
    if (errorText) throw new Error(errorText)
    const isLoaded = await Promise.race([load, wait(LOAD_TIMEOUT_MS)])
    if (status >= 400) throw new Error(`it answered ${status}`)
    if (!isLoaded) throw new Error('it never finished loading')
    await page.evaluate(() => document.fonts.ready.then(() => true))
    await wait(SETTLE_MS)
    await page.evaluate(holdVideos)

    const look = async (format = 'png') => {
      await page.evaluate(hidePopups)
      const { data } = await page.send('Page.captureScreenshot', { format })
      return Buffer.from(data, 'base64')
    }

    // An empty strip at the bottom goes by laying the page out a little smaller, not by a crop. A
    // width that cuts something off at the side is passed over, even if some of the strip stays.
    const whole = (await look()).toString('base64')
    const strip = await withPage(browser, blank => blank.evaluate(findStrip, whole))
    let width = Math.ceil(device.width * (1 - strip))
    if (strip > 0 && !device.mobile && width >= MIN_DESKTOP_WIDTH) {
      const layOut = async next => {
        await setView(next, Math.floor((next * device.height) / device.width))
        await wait(2000)
      }
      await layOut(ROOMY_WIDTH)
      await page.evaluate(markWhole)
      await layOut(width)
      while (width < ROOMY_WIDTH && (await page.evaluate(isAnyCut))) {
        width = Math.min(width + WIDTH_STEP, ROOMY_WIDTH)
        await layOut(width)
      }
    }

    const hasMoved = async (before, after) =>
      (await readTogether(browser, [before, after]))[1].moved > STILL_SHARE
    const deadline = Date.now() + WATCH_MS
    // JPEG is quicker to take, so more looks fit in the same time.
    let first = await look('jpeg')
    let restingSince = Date.now()
    let agreeing = 0
    while (agreeing < MIN_LOOKS || Date.now() - restingSince < REST_MS) {
      if (Date.now() > deadline) throw new Error('it never holds still')
      // Uneven gaps, so a page that repeats itself can't be met at the same point every time.
      await wait(Math.random() * 1000)
      const next = await look('jpeg')
      if (await hasMoved(first, next)) {
        first = next
        restingSince = Date.now()
        agreeing = 0
      } else agreeing++
    }
    const bytes = await look()
    if (await hasMoved(first, bytes)) throw new Error('it never holds still')

    if (failedStyles.length > 0) throw new Error(`a stylesheet failed: ${failedStyles[0]}`)
    const fault = await page.evaluate(findFault, failedImages)
    if (fault) throw new Error(fault)
    if (bytes.length < MIN_IMAGE_BYTES) throw new Error('it never painted')
    return bytes
  })
}
