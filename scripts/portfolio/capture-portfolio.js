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
import { execFile, spawn } from 'node:child_process'
import {
  access,
  appendFile,
  mkdir,
  mkdtemp,
  readFile,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import {
  PORTFOLIO_PROJECTS,
  portfolioPreviewSrc,
} from '../../src/constants/portfolio/PortfolioConstants.js'
import { wait } from '../../lib/utils/time/WaitUtility.js'

const run = promisify(execFile)

const PUBLIC_DIR = resolve(fileURLToPath(new URL('.', import.meta.url)), '../../public')

const CHROME_PATHS = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean)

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

const ATTEMPTS = 2
const RETRY_DELAY_MS = 8000
const START_TIMEOUT_MS = 30_000
const REPLY_TIMEOUT_MS = 60_000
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

// The share of the picture that has to differ before a committed file is replaced. Less than this
// is the noise between two renders of an unchanged page.
const MOVED_SHARE = 0.004

// Looks this close show a page at rest.
const STILL_SHARE = 0.002

// A new picture with less than this share of the old one's hard edges has lost most of the page.
const KEPT_DETAIL = 1 / 3

// A site's desktop layout holds down to this width.
const MIN_DESKTOP_WIDTH = 1024
// Tells which parts belong whole in the picture: at the width it is taken, some are already cut.
const ROOMY_WIDTH = 1280
const WIDTH_STEP = 12

/** Opens a Chrome and returns `send(method, params, sessionId)`, `on(listener)` and `close()`. */
async function openChrome() {
  let binary = null
  for (const path of CHROME_PATHS) {
    if (
      await access(path).then(
        () => true,
        () => false
      )
    ) {
      binary = path
      break
    }
  }
  if (!binary) throw new Error('no Chrome found — set CHROME_PATH to one.')

  const profile = await mkdtemp(join(tmpdir(), 'portfolio-capture-'))
  const chrome = spawn(
    binary,
    [
      '--headless=new',
      '--remote-debugging-port=0',
      `--user-data-dir=${profile}`,
      '--no-first-run',
      '--hide-scrollbars',
      '--mute-audio',
      '--force-color-profile=srgb',
      // Linux otherwise rounds letter widths, which loosens text and wraps a tight menu.
      '--font-render-hinting=none',
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] }
  )
  const isGone = () => chrome.exitCode !== null || chrome.signalCode !== null || !chrome.pid
  const close = async () => {
    if (!isGone()) {
      const gone = new Promise(done => chrome.once('exit', done))
      chrome.kill('SIGKILL')
      await Promise.race([gone, wait(5000)])
    }
    await rm(profile, { recursive: true, force: true, maxRetries: 5 }).catch(() => {})
  }

  let socket = null
  try {
    const endpoint = await new Promise((done, fail) => {
      let log = ''
      chrome.stderr.on('data', chunk => {
        log += chunk
        const address = /DevTools listening on (ws:\S+)/.exec(log)
        if (address) done(address[1])
      })
      chrome.on('error', fail)
      chrome.on('exit', () => fail(new Error(`Chrome closed before it was ready: ${log}`)))
      setTimeout(() => fail(new Error('Chrome never started')), START_TIMEOUT_MS).unref()
    })
    socket = new WebSocket(endpoint)
    await new Promise((done, fail) => {
      socket.addEventListener('open', done)
      socket.addEventListener('error', () => fail(new Error('Chrome refused the connection')))
    })
  } catch (error) {
    await close()
    throw error
  }

  let lastId = 0
  const pending = new Map()
  const listeners = new Set()
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data)
    if (!message.id) {
      for (const listener of listeners) listener(message)
      return
    }
    const waiting = pending.get(message.id)
    pending.delete(message.id)
    if (message.error) waiting?.fail(new Error(message.error.message))
    else waiting?.done(message.result)
  })

  socket.addEventListener('close', () => {
    for (const waiting of pending.values()) waiting.fail(new Error('Chrome closed'))
    pending.clear()
  })

  return {
    send: (method, params = {}, sessionId) =>
      new Promise((done, fail) => {
        if (socket.readyState !== WebSocket.OPEN) {
          fail(new Error('Chrome closed'))
          return
        }
        const id = ++lastId
        const timer = setTimeout(() => {
          pending.delete(id)
          fail(new Error(`no answer to ${method}`))
        }, REPLY_TIMEOUT_MS)
        pending.set(id, {
          done: result => {
            clearTimeout(timer)
            done(result)
          },
          fail: error => {
            clearTimeout(timer)
            fail(error)
          },
        })
        socket.send(JSON.stringify({ id, method, params, sessionId }))
      }),
    on: listener => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    close,
  }
}

/** Runs `visit(page)` in a private tab that is thrown away afterwards. */
async function withPage(browser, visit) {
  const { browserContextId } = await browser.send('Target.createBrowserContext')
  try {
    const { targetId } = await browser.send('Target.createTarget', {
      url: 'about:blank',
      browserContextId,
    })
    const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true })
    const send = (method, params) => browser.send(method, params, sessionId)
    return await visit({
      send,
      on: listener =>
        browser.on(message => {
          if (message.sessionId === sessionId) listener(message)
        }),
      evaluate: async (fn, ...args) => {
        const { result, exceptionDetails } = await send('Runtime.evaluate', {
          expression: `(${fn})(...${JSON.stringify(args)})`,
          awaitPromise: true,
          returnByValue: true,
        })
        if (exceptionDetails) {
          throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text)
        }
        return result.value
      },
    })
  } finally {
    await browser.send('Target.disposeBrowserContext', { browserContextId }).catch(() => {})
  }
}

/** Runs in the page before its own code: the same "random" picks each time, so a site that shuffles
 * its hero shows the same one every night. */
function fixRandom() {
  let seed = 1
  Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
}

/** Runs in the page: stops each large video on its sharpest frame, never a dark cut. */
async function holdVideos() {
  const seek = (video, time) =>
    new Promise(done => {
      video.addEventListener('seeked', done, { once: true })
      setTimeout(done, 5000)
      video.currentTime = time
    })
  const detail = video => {
    // Read at the video's own size, since a smaller copy hides a smear.
    const canvas = new OffscreenCanvas(video.videoWidth, video.videoHeight)
    const brush = canvas.getContext('2d', { willReadFrequently: true })
    brush.drawImage(video, 0, 0)
    const { data } = brush.getImageData(0, 0, canvas.width, canvas.height)
    let sum = 0
    for (let at = 4; at < data.length; at += 4) {
      if (Math.abs(data[at + 1] - data[at - 3]) > 24) sum++
    }
    return sum
  }
  for (const video of document.querySelectorAll('video')) {
    const isLarge = video.clientWidth * video.clientHeight > (innerWidth * innerHeight) / 2
    if (!isLarge || !Number.isFinite(video.duration)) continue
    // Some sites fade to another clip near a video's end, so the page isn't told about the search.
    for (const event of ['timeupdate', 'ended', 'pause']) {
      addEventListener(event, heard => heard.stopImmediatePropagation(), true)
    }
    video.play = () => Promise.resolve()
    video.pause()
    let best = { time: video.currentTime, score: -1 }
    try {
      // The first tenth and the last fifth are left out: that is where title cards are.
      for (let step = 2; step <= 16; step++) {
        const time = (video.duration * step) / 20
        await seek(video, time)
        const score = detail(video)
        if (score > best.score) best = { time, score }
      }
    } catch {
      // A video from another host can't be read, and stays on the frame it was stopped at.
    }
    await seek(video, best.time)
  }
}

/**
 * Runs in the page. Hides whatever sits over the page rather than in it, and
 * clicks nothing, so no consent is given and no form is touched.
 *
 * A layer goes when it is an open dialog, when it covers the middle of the page with the page's
 * own content underneath, or when it is a pinned notice about cookies or a mailing list. A header
 * or a call bar is none of those, and a pinned background has the content above it, not below.
 */
function hidePopups() {
  const width = innerWidth
  const height = innerHeight
  const NOTICE =
    /\bcookies?\b|\bconsent\b|newsletter|subscribe|mailing list|\d+\s*% off|discount|promo code/i
  const hidden = new Set()

  const parentOf = node =>
    node.assignedSlot ?? node.parentElement ?? node.getRootNode().host ?? null
  const isShown = node =>
    node.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
    node.getBoundingClientRect().width > 0
  const hide = node => {
    node.style.setProperty('display', 'none', 'important')
    hidden.add(node)
  }
  const layerOf = node => {
    let layer = null
    for (let at = node; at && at !== document.body; at = parentOf(at)) {
      if (getComputedStyle(at).position === 'fixed') layer = at
    }
    return layer
  }
  const everything = root =>
    [...root.querySelectorAll('*')].flatMap(node =>
      node.shadowRoot ? [node, ...everything(node.shadowRoot)] : [node]
    )
  const isContent = node =>
    /^(IMG|VIDEO|CANVAS|SVG|PICTURE)$/i.test(node.tagName) ||
    [...node.childNodes].some(child => child.nodeType === 3 && child.data.trim())

  const nodes = everything(document.body)

  for (const node of nodes) {
    const isDialog =
      node.matches('dialog[open], [aria-modal="true"], [role="dialog"], [role="alertdialog"]') &&
      isShown(node)
    if (isDialog) {
      const box = node.getBoundingClientRect()
      const isInView =
        box.bottom > 0 && box.right > 0 && box.top < height && box.left < width && box.height > 0
      if (isInView) hide(layerOf(node) ?? node)
    }
  }

  // Five points around the middle; a layer has to hold most of them.
  const points = [
    [0.5, 0.5],
    [0.4, 0.4],
    [0.6, 0.4],
    [0.4, 0.6],
    [0.6, 0.6],
  ]
  const covering = new Map()
  for (const [x, y] of points) {
    const stack = document.elementsFromPoint(width * x, height * y)
    const layer = stack.length ? layerOf(stack[0]) : null
    if (!layer || hidden.has(layer)) continue
    const isOverContent = nodes.some(node => {
      if (layer.contains(node) || node.contains(layer) || layerOf(node) || !isContent(node)) {
        return false
      }
      const box = node.getBoundingClientRect()
      return box.top < height * 0.8 && box.bottom > height * 0.2 && isShown(node)
    })
    if (isOverContent) covering.set(layer, (covering.get(layer) ?? 0) + 1)
  }
  for (const [layer, count] of covering) if (count >= 3) hide(layer)

  for (const node of nodes) {
    if (getComputedStyle(node).position !== 'fixed' || !isShown(node)) continue
    const box = node.getBoundingClientRect()
    const isHeader = box.top <= 1 && box.height < height * 0.3 && node.querySelector('nav, a img')
    if (!isHeader && NOTICE.test(node.innerText ?? '')) hide(node)
    // The dimming sheet some popups draw beside themselves.
    const isScrim =
      hidden.size > 0 &&
      box.width >= width * 0.95 &&
      box.height >= height * 0.95 &&
      !node.innerText?.trim() &&
      !node.querySelector('img, video, canvas') &&
      getComputedStyle(node).pointerEvents !== 'none'
    if (isScrim) hide(node)
  }
  // An open popup also holds an empty strip at the right for the scrollbar it took away.
  if (hidden.size > 0) {
    document.documentElement.style.setProperty('scrollbar-gutter', 'auto', 'important')
    document.body.style.removeProperty('padding-right')
  }
}

/**
 * Runs in the page. Reads pictures in order and says of each how much `detail` it holds and what
 * share of it, from 0 to 1, has `moved` since the one before.
 */
async function readPictures(...sources) {
  const gap = (a, i, b, j) =>
    Math.max(Math.abs(a[i] - b[j]), Math.abs(a[i + 1] - b[j + 1]), Math.abs(a[i + 2] - b[j + 2]))
  const readings = []
  let before = null
  for (const source of sources) {
    const image = new Image()
    // The decoder reads the real format from the bytes, whatever the label says.
    image.src = `data:image/webp;base64,${source}`
    await image.decode()
    // Quarter size, so a shift in how letter edges are smoothed averages out.
    const canvas = new OffscreenCanvas(image.width / 4, image.height / 4)
    const brush = canvas.getContext('2d', { willReadFrequently: true })
    brush.imageSmoothingQuality = 'high'
    brush.drawImage(image, 0, 0, canvas.width, canvas.height)
    const { data } = brush.getImageData(0, 0, canvas.width, canvas.height)
    let detail = 0
    let moved = 0
    for (let at = 0; at < data.length; at += 4) {
      // Only a hard edge counts, so lettering outweighs the grain of a photo.
      if (at > 0 && gap(data, at, data, at - 4) > 48) detail++
      if (before?.length !== data.length || gap(before, at, data, at) > 24) moved++
    }
    readings.push({ detail, moved: moved / (data.length / 4) })
    before = data
  }
  return readings
}

/**
 * Runs in the page. Says what share of a PNG's height is a plain band along the bottom, where the
 * next section begins with empty space. It is read at full size, since a pixel can wrap a menu.
 */
async function findStrip(source) {
  const image = new Image()
  image.src = `data:image/png;base64,${source}`
  await image.decode()
  const { width, height } = image
  const canvas = new OffscreenCanvas(width, height)
  const brush = canvas.getContext('2d', { willReadFrequently: true })
  brush.drawImage(image, 0, 0)
  const { data } = brush.getImageData(0, 0, width, height)
  const last = (width * height - 1) * 4
  const plainShare = row => {
    let plain = 0
    for (let at = row * width * 4; at < (row + 1) * width * 4; at += 4) {
      const isPlain = [0, 1, 2].every(channel => data[at + channel] === data[last + channel])
      if (isPlain) plain++
    }
    return plain / width
  }
  let top = height
  while (top > 0 && plainShare(top - 1) === 1) top--
  // Only a band with an edge right across it is a strip; the empty foot of a hero is not.
  const isStrip = top > 0 && top < height && plainShare(top - 1) < 0.1
  return isStrip ? (height - top) / height : 0
}

/** Runs in the page: remembers the text, pictures and controls that are whole in the view. */
function markWhole() {
  window.wholeParts = [...document.querySelectorAll('body *')].filter(node => {
    const box = node.getBoundingClientRect()
    return (
      (node.matches('a, button, input, select, img, svg') ||
        [...node.childNodes].some(child => child.nodeType === 3 && child.data.trim())) &&
      node.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
      box.bottom > 0 &&
      box.top < innerHeight &&
      box.left >= 0 &&
      box.right <= innerWidth
    )
  })
}

/** Runs in the page: whether any of those now crosses the left or right edge. */
function isAnyCut() {
  return window.wholeParts.some(node => {
    const box = node.getBoundingClientRect()
    return box.width > 0 && (box.left < -0.5 || box.right > innerWidth + 0.5)
  })
}

const readTogether = (browser, pictures) =>
  withPage(browser, page =>
    page.evaluate(readPictures, ...pictures.map(bytes => bytes.toString('base64')))
  )

/**
 * Runs in the page. Names what shows it is broken although it answered: an error page's words on a
 * page with little else, or a picture that failed in a large part of the view.
 */
function findFault(failedImages) {
  const words = `${document.title}\n${document.body.innerText}`.trim()
  const ERROR =
    /application error|something went wrong|(temporarily|currently|is) unavailable|under maintenance|(page|site|deployment)( \w+)* not found|bad gateway|access denied|verify(ing)? you are human|just a moment/i
  if (words.length < 800 && ERROR.test(words)) return `it shows an error: ${ERROR.exec(words)[0]}`

  const isLarge = node => {
    const box = node.getBoundingClientRect()
    const wide = Math.min(box.right, innerWidth) - Math.max(box.left, 0)
    const tall = Math.min(box.bottom, innerHeight) - Math.max(box.top, 0)
    return wide > 0 && tall > 0 && wide * tall > innerWidth * innerHeight * 0.05
  }
  for (const node of document.querySelectorAll('*')) {
    const shown = `${node.currentSrc ?? ''} ${getComputedStyle(node).backgroundImage}`
    const failed = failedImages.find(url => shown.includes(url))
    if (failed && isLarge(node)) return `a main picture failed: ${failed}`
  }
  return null
}

/** Loads a site in one device's view and returns the settled picture as PNG bytes. */
function photograph(browser, project, device) {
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
