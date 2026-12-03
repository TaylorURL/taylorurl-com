/**
 * Public Google Presence Check: GET ?site=<host or url> returns PageSpeed scores and page facts,
 * never wording. The address is untrusted: non-public hosts are refused, five checks per
 * 15 minutes per caller, and answers are cached a day at the edge.
 */
import { servedHereOr404 } from '../lib/utils/http/GuardUtility.js'
import { callerAddress, callerWindow } from '../lib/utils/http/RateUtility.js'
import { target } from '../lib/utils/http/TargetUtility.js'

export { target }

const PSI = 'https://www.googleapis.com/pagespeedonline/v5/runPagespeed'
const CATEGORIES = ['performance', 'accessibility', 'best-practices', 'seo']
const API_KEY = process.env.GOOGLE_PAGESPEED_API_KEY || ''

// Ask for mobile and desktop one at a time: Google queues runs that overlap, making both slow.
const PSI_TIMEOUT_MS = 60_000
// Desktop is extra, so it waits less and is dropped on timeout.
const PSI_EXTRA_TIMEOUT_MS = 30_000
const PAGE_TIMEOUT_MS = 8000
const FILE_TIMEOUT_MS = 5000

// Characters; only the <head> is read, and it comes well before this.
const PAGE_LIMIT = 300_000

const USER_AGENT =
  'Mozilla/5.0 (compatible; TaylorURLTools/1.0; +https://www.taylorurl.com/tools/google-presence-check)'

const READS = callerWindow({ limit: 5, windowMs: 15 * 60 * 1000 })

export const config = { maxDuration: 300 }

// Lighthouse scores are 0 to 1; this returns 0 to 100.
function score(categories, key) {
  const raw = categories?.[key]?.score
  return typeof raw === 'number' ? Math.round(raw * 100) : null
}

function millis(audits, key) {
  const raw = audits?.[key]?.numericValue
  return typeof raw === 'number' ? Math.round(raw) : null
}

// null means the audit did not apply to the page.
function audited(audits, key) {
  const audit = audits?.[key]
  if (!audit || typeof audit.score !== 'number') return null
  return audit.score >= 0.9
}

// Wasted bytes sit on each image's sub-items, not the top level, which reads as empty.
function wastedImageBytes(audits) {
  const items = audits?.['image-delivery-insight']?.details?.items
  if (!Array.isArray(items)) return null
  let wasted = 0
  for (const item of items) {
    for (const sub of item?.subItems?.items ?? []) {
      if (typeof sub?.wastedBytes === 'number') wasted += sub.wastedBytes
    }
  }
  return Math.round(wasted)
}

// A quota refusal (429) keeps its own message because the visitor can fix it by waiting.
async function measure(url, strategy, timeoutMs = PSI_TIMEOUT_MS) {
  const query = new URLSearchParams({ url, strategy })
  for (const category of CATEGORIES) query.append('category', category)
  if (API_KEY) query.set('key', API_KEY)

  let response
  try {
    response = await fetch(`${PSI}?${query}`, { signal: AbortSignal.timeout(timeoutMs) })
  } catch (cause) {
    // This message reaches the visitor, so the abort's programmer wording is replaced.
    const error = new Error(
      cause.name === 'TimeoutError' || cause.name === 'AbortError'
        ? 'Google took too long to load that address. It may be slow or refusing automated visits.'
        : 'The measurement service could not be reached.'
    )
    error.status = 504
    throw error
  }
  if (response.status === 429) {
    const error = new Error('Google is rate limiting the measurement. Try again in a few minutes.')
    error.status = 429
    throw error
  }
  if (!response.ok) {
    // Google's error body goes only to the log; it would mislead a business owner.
    const said = await response.text().catch(() => '')
    const detail = API_KEY ? said.replaceAll(API_KEY, '[redacted]') : said
    console.error(
      `site-audit: PageSpeed answered ${response.status} for ${url}`,
      detail.slice(0, 500)
    )
    const error = new Error(
      response.status === 400
        ? 'Google could not load that address. Check it opens in a browser.'
        : 'Google could not finish reading that site just now. Try again in a few minutes.'
    )
    error.status = response.status === 400 ? 400 : 502
    throw error
  }

  const payload = await response.json()
  const lighthouse = payload?.lighthouseResult
  const categories = lighthouse?.categories ?? {}
  const audits = lighthouse?.audits ?? {}

  return {
    scores: {
      performance: score(categories, 'performance'),
      accessibility: score(categories, 'accessibility'),
      bestPractices: score(categories, 'best-practices'),
      seo: score(categories, 'seo'),
    },
    lab: {
      fcpMs: millis(audits, 'first-contentful-paint'),
      lcpMs: millis(audits, 'largest-contentful-paint'),
      tbtMs: millis(audits, 'total-blocking-time'),
      siMs: millis(audits, 'speed-index'),
      cls: audits?.['cumulative-layout-shift']?.numericValue ?? null,
    },
    checks: {
      viewport: audited(audits, 'meta-viewport'),
      viewportSized: audited(audits, 'viewport-insight'),
      renderBlocking: audited(audits, 'render-blocking-insight'),
      unsizedImages: audited(audits, 'unsized-images'),
      responsiveImages: audited(audits, 'image-size-responsive'),
      https: audited(audits, 'is-on-https'),
      imageAlt: audited(audits, 'image-alt'),
    },
    imageBytes: wastedImageBytes(audits),
    field: fieldRecord(payload?.loadingExperience?.metrics),
    finalUrl: lighthouse?.finalUrl ?? lighthouse?.finalDisplayedUrl ?? null,
  }
}

// Real-visitor data at the 75th percentile, which Google's thresholds use. Low-traffic sites get null.
function fieldRecord(metrics) {
  if (!metrics) return null
  const at = key => {
    const value = metrics?.[key]?.percentile
    return typeof value === 'number' ? value : null
  }
  const lcpMs = at('LARGEST_CONTENTFUL_PAINT_MS')
  const inpMs = at('INTERACTION_TO_NEXT_PAINT')
  const clsRaw = at('CUMULATIVE_LAYOUT_SHIFT_SCORE')
  if (lcpMs === null && inpMs === null && clsRaw === null) return null
  return { lcpMs, inpMs, cls: clsRaw === null ? null : clsRaw / 100 }
}

async function readPage(url) {
  try {
    const response = await fetch(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(PAGE_TIMEOUT_MS),
      headers: { Accept: 'text/html,application/xhtml+xml', 'User-Agent': USER_AGENT },
    })
    if (!response.ok) return null
    if (!(response.headers.get('content-type') || '').includes('text/html')) return null
    return { html: (await response.text()).slice(0, PAGE_LIMIT), url: response.url }
  } catch {
    return null
  }
}

async function readFile(origin, path) {
  try {
    const response = await fetch(`${origin}${path}`, {
      redirect: 'follow',
      signal: AbortSignal.timeout(FILE_TIMEOUT_MS),
      headers: { 'User-Agent': USER_AGENT },
    })
    if (!response.ok) return { present: false }
    return { present: true, body: (await response.text()).slice(0, 20_000) }
  } catch {
    return { present: false }
  }
}

const between = (html, pattern) => {
  const found = html.match(pattern)
  return found ? found[1].trim() : null
}

const attribute = (tag, name) => {
  const found = tag.match(new RegExp(`${name}\\s*=\\s*["']([^"']*)["']`, 'i'))
  return found ? found[1].trim() : null
}

function metaContent(html, key) {
  const tags = html.match(/<meta\b[^>]*>/gi) || []
  for (const tag of tags) {
    const named = attribute(tag, 'name') || attribute(tag, 'property')
    if (named && named.toLowerCase() === key) return attribute(tag, 'content')
  }
  return null
}

// Regex, not a DOM parser: only a few head tags are needed, and a parser costs more than it gives.
function inspect(html) {
  const headings = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi) || []
  const images = html.match(/<img\b[^>]*>/gi) || []
  const withAlt = images.filter(tag => {
    const alt = attribute(tag, 'alt')
    return alt !== null && alt.length > 0
  })

  // Read properties, not just types: schema.org has about a hundred LocalBusiness subtypes.
  const blocks = html.match(/<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi) || []
  const types = new Set()
  const carries = { address: false, telephone: false, hours: false, geo: false }

  for (const block of blocks) {
    const body = block.replace(/^[\s\S]*?>/, '').replace(/<\/script>$/i, '')
    try {
      const collect = node => {
        if (Array.isArray(node)) return node.forEach(collect)
        if (!node || typeof node !== 'object') return
        const type = node['@type']
        if (typeof type === 'string') types.add(type)
        if (Array.isArray(type)) type.forEach(one => types.add(one))
        if (node.address) carries.address = true
        if (node.telephone) carries.telephone = true
        if (node.openingHours || node.openingHoursSpecification) carries.hours = true
        if (node.geo) carries.geo = true
        for (const value of Object.values(node)) {
          if (value && typeof value === 'object') collect(value)
        }
      }
      collect(JSON.parse(body))
    } catch {
      // Google skips a block that will not parse, so it is skipped here too.
    }
  }

  const title = between(html, /<title\b[^>]*>([\s\S]*?)<\/title>/i)
  const description = metaContent(html, 'description')

  return {
    title: title ? { text: title, length: title.length } : null,
    description: description ? { text: description, length: description.length } : null,
    h1Count: headings.length,
    imageCount: images.length,
    imagesWithAlt: withAlt.length,
    ogImage: Boolean(metaContent(html, 'og:image')),
    ogTitle: Boolean(metaContent(html, 'og:title')),
    ogDescription: Boolean(metaContent(html, 'og:description')),
    favicon: /<link\b[^>]*rel\s*=\s*["'][^"']*icon[^"']*["'][^>]*>/i.test(html),
    viewport: Boolean(metaContent(html, 'viewport')),
    canonical: /<link\b[^>]*rel\s*=\s*["']canonical["'][^>]*>/i.test(html),
    schemaTypes: [...types],
    schemaCarries: carries,
  }
}

// Checks that the bare and www hosts end up at the same place; if not, search ranking is split.
async function origins(url) {
  const bare = url.hostname.replace(/^www\./i, '')
  const pair = [`https://${bare}`, `https://www.${bare}`]

  const landed = await Promise.all(
    pair.map(async origin => {
      try {
        const response = await fetch(origin, {
          redirect: 'follow',
          signal: AbortSignal.timeout(FILE_TIMEOUT_MS),
          headers: { 'User-Agent': USER_AGENT },
        })
        return response.ok ? new URL(response.url).host.toLowerCase() : null
      } catch {
        return null
      }
    })
  )

  const [plain, prefixed] = landed
  return {
    bare: plain,
    www: prefixed,
    agree: Boolean(plain && prefixed && plain === prefixed),
    reachable: Boolean(plain || prefixed),
  }
}

// The report is built from mobile; a slow or failed desktop run must not sink it.
async function optional(url, strategy) {
  try {
    return await measure(url, strategy, PSI_EXTRA_TIMEOUT_MS)
  } catch {
    return null
  }
}

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET')
    response.status(405).json({ error: 'GET only' })
    return
  }

  // Checked before the rate limit so a typo does not use up one of the five checks.
  const chosen = target(request.query.site)
  if (chosen.fault) {
    response.status(400).json({ error: chosen.fault })
    return
  }

  if (!READS.allows(callerAddress(request))) {
    response.setHeader('Retry-After', String(READS.windowMs / 1000))
    response.status(429).json({ error: 'Too many checks from this connection. Try again later.' })
    return
  }

  const { url } = chosen
  const address = url.toString()

  try {
    // The site reads hit the visitor's server, not Google, so they run alongside mobile.
    const [mobile, page, robots, sitemap, hosts] = await Promise.all([
      measure(address, 'mobile'),
      readPage(address),
      readFile(url.origin, '/robots.txt'),
      readFile(url.origin, '/sitemap.xml'),
      origins(url),
    ])
    const desktop = await optional(address, 'desktop')

    response.setHeader(
      'Cache-Control',
      'public, max-age=0, s-maxage=86400, stale-while-revalidate=86400'
    )
    response.status(200).json({
      site: { requested: address, host: url.host, https: url.protocol === 'https:' },
      mobile,
      desktop,
      page: page ? inspect(page.html) : null,
      robots: { present: robots.present, sitemapNamed: /sitemap:/i.test(robots.body || '') },
      sitemap: { present: sitemap.present },
      hosts,
      readAt: new Date().toISOString(),
    })
  } catch (cause) {
    const status = cause.status && cause.status < 600 ? cause.status : 502
    response.status(status).json({ error: cause.message || 'The check could not be completed.' })
  }
}
