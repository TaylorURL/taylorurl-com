/**
 * Picks which businesses are worth writing to and finds the contact address on each one's own site.
 * Only an address at the listed domain counts. Preference: a person's name, then info@, then a desk like sales@.
 * Each run also re-applies every rule to stored rows, both ways: newly caught rows are skipped, and rule-skipped
 * rows no rule catches any more return to 'found'. Hand skips from the console are never undone.
 */

import { servedHereOr404 } from '../../lib/utils/http/GuardUtility.js'
import { mapWithLimit, runJob } from '../../lib/services/outreach/OutreachRuntimeService.js'
import { field } from '../../lib/utils/db/FieldUtility.js'
import {
  bareHost,
  chainDomainReason,
  chainDomainsIn,
  corporateReason,
  corporateSignsIn,
  hostOf,
  platformOf,
  rowRuleOf,
  rowRuleWrote,
} from '../../lib/utils/outreach/prospects/ExclusionUtility.js'
import {
  digitsOf,
  findSite,
  USER_AGENT,
} from '../../lib/services/outreach/prospects/SiteSearchService.js'
import { mailboxKind, shapeOf } from '../../lib/utils/outreach/prospects/AddressUtility.js'

/**
 * Held at what has actually finished: page scanning is synchronous, so doubling BATCH and
 * CONCURRENCY ran past five minutes, and a killed run discards the whole batch.
 */
const BATCH = 24
/** Moves with BATCH: two rows deep at about 40 s worst case each stays inside the 300 s window. */
const CONCURRENCY = 12
const FETCH_TIMEOUT_MS = 6000
/** Characters of a page read; an address printed past this is not found. */
const PAGE_LIMIT = 300_000
const EMAIL_MAX = 254

/** Kept apart because they retry on different clocks: no answer means the site was never read. */
const NO_ADDRESS = 'no address published on the site'
const NO_ANSWER = 'the site did not answer'

/** Records whether the listing has a phone; the no-site search is not repeated to find out later. */
const NO_SITE_PHONE = 'no site of their own, and a number on the listing'
const NO_SITE = 'no site of their own, and no number on the listing'

/** Days before a dead end is read again. Nothing counts attempts, so age is the only bound. */
const RETRY_AFTER_DAYS = {
  [NO_ANSWER]: 3,
  [NO_ADDRESS]: 30,
  [NO_SITE_PHONE]: 30,
  [NO_SITE]: 30,
  // Legacy reason from before the site search; such rows are re-read once and rewritten.
  'no website listed': 30,
}
/** Only these reasons imply the row still names a website. */
const READ_FROM_A_SITE = new Set([NO_ANSWER, NO_ADDRESS])
/** Capped so retries cannot crowd out fresh listings. */
const RETRY_LIMIT = 100

const SWEEP_PAGE = 1000
/** Well past the size of the search grid. */
const SWEEP_PAGES = 10
const SWEEP_CHUNK = 200

// Rows already written to are history; skipping them would say no message was sent.
const SWEEPABLE = new Set(['found', 'enriched', 'audited', 'queued'])

const RETIRED = 'address passed over: the sender no longer writes to it'

export const config = { maxDuration: 300 }

/** A contact page is where a business puts the address it wants used. */
const CONTACT_RANK = 2

/** Kept short: every guessed path costs a fetch on every prospect that lacks it. */
const GUESSED = [
  { path: '/contact', rank: CONTACT_RANK },
  { path: '/contact-us', rank: CONTACT_RANK },
  { path: '/about', rank: 1 },
]

const MAILTO = /mailto:([^"'?\s>]+)/gi
const BARE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g

/**
 * Anchors only: other hrefs are stylesheets and icons, which would fill the follow budget.
 * Careers and locations pages are left out: they carry no address, and a locations page trips the corporate rule.
 */
const ANCHOR = /<a\b[^>]*?\bhref\s*=\s*["']([^"']+)["']/gi
const CONTACT_PAGE = /^(?:contact|reach-?us|get-in-touch)/
const ABOUT_PAGE = /^(?:about|who-we-are|our-(?:company|story|team))/

/** Keeps a prospect at the four page reads the fetch budget is sized for. */
const FOLLOW_LIMIT = 3

// A srcset like logo@2x.png matches the address pattern; nothing ending in a file extension is an address.
const ASSET_ENDING =
  /\.(png|jpe?g|gif|webp|svg|avif|ico|bmp|css|js|json|woff2?|ttf|mp4|webm|pdf|zip)$/i

function siteUrl(website) {
  const value = typeof website === 'string' ? website.trim() : ''
  if (!value) return null
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url : null
  } catch {
    return null
  }
}

/**
 * Returns { html, url } or null. The url is where the redirect landed, so relative links resolve
 * correctly; the allowed address domain is still decided from the listing, since redirects can end anywhere.
 */
async function page(url, get = fetch) {
  try {
    const upstream = await get(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { Accept: 'text/html,application/xhtml+xml', 'User-Agent': USER_AGENT },
    })
    if (!upstream.ok) return null
    if (!(upstream.headers.get('content-type') || '').includes('text/html')) return null
    return { html: (await upstream.text()).slice(0, PAGE_LIMIT), url: upstream.url || url }
  } catch {
    return null
  }
}

/** `linkedOnly` keeps only mailto addresses, the ones someone chose to publish on a platform page. */
function addressesIn(html, linkedOnly = false) {
  const found = []
  const seen = new Set()

  const keep = value => {
    let email = value.trim().toLowerCase().replace(/\.$/, '')
    try {
      email = decodeURIComponent(email)
    } catch {
      // A stray percent in a mailto is not an escape; the address stands as written.
    }
    if (email.length > EMAIL_MAX || ASSET_ENDING.test(email) || seen.has(email)) return
    seen.add(email)
    found.push(email)
  }

  for (const match of html.matchAll(MAILTO)) keep(match[1])
  if (!linkedOnly) for (const match of html.matchAll(BARE)) keep(match[0])
  return found
}

function ownDomain(email, host) {
  const domain = email.slice(email.indexOf('@') + 1)
  const site = bareHost(host)
  return domain === site || site.endsWith(`.${domain}`) || domain.endsWith(`.${site}`)
}

/** Kind outranks page: any name beats any info@, which beats any sales@. Zero is a machine's box. */
function worth(email, rank) {
  const kind = mailboxKind(email.slice(0, email.indexOf('@')))
  if (kind === 'person') return rank * 100
  if (kind === 'general') return rank * 10
  if (kind === 'department') return rank
  return 0
}

/** Must equal the top of the worth scale, or the crawl stops before the page with the owner's name. */
const BEST_WORTH = 200

/** The best address at the site's own domain on one page, or null. Exported for page-only checks. */
export function contactIn(html, host, rank) {
  let best = null
  for (const email of addressesIn(html)) {
    if (!ownDomain(email, host)) continue
    const score = worth(email, rank)
    if (score > (best?.score ?? 0)) best = { email, score }
  }
  return best
}

const pathKey = path => path.toLowerCase().replace(/\/+$/, '') || '/'

const pageName = path => path.split('/').filter(Boolean).pop() ?? ''

/**
 * Contact and about pages a page links to on the same site, contact first, capped at FOLLOW_LIMIT.
 * Exported for page-only checks.
 */
export function linkedPages(html, base) {
  const found = new Map()
  const home = bareHost(new URL(base).hostname)
  for (const match of String(html ?? '').matchAll(ANCHOR)) {
    let target
    try {
      target = new URL(match[1], base)
    } catch {
      continue
    }
    if (target.protocol !== 'http:' && target.protocol !== 'https:') continue
    if (bareHost(target.hostname) !== home) continue
    const path = pathKey(target.pathname)
    if (ASSET_ENDING.test(path) || found.has(path)) continue
    const named = pageName(path)
    const rank = CONTACT_PAGE.test(named) ? CONTACT_RANK : ABOUT_PAGE.test(named) ? 1 : 0
    if (!rank) continue
    target.hash = ''
    found.set(path, { url: target.toString(), path, rank })
  }
  return [...found.values()].sort((a, b) => b.rank - a.rank).slice(0, FOLLOW_LIMIT)
}

const guessed = base =>
  GUESSED.map(({ path, rank }) => ({ url: new URL(path, base).toString(), path, rank }))

/** Guesses fill in only when the site links no contact page, since script-drawn menus leave no link. */
function pagesAfter(url, home, host) {
  // A root that answered nothing still gets the guessed paths.
  if (!home) return guessed(url.toString())
  // A home page served from another domain is another site; nothing there is followed.
  if (!ownSite(home.url, host)) return []

  const linked = linkedPages(home.html, home.url)
  if (linked.some(entry => entry.rank === CONTACT_RANK)) return linked
  const named = new Set(linked.map(entry => entry.path))
  return [...linked, ...guessed(home.url).filter(entry => !named.has(entry.path))]
    .sort((a, b) => b.rank - a.rank)
    .slice(0, FOLLOW_LIMIT)
}

function ownSite(landed, host) {
  const there = hostOf(landed)
  const here = bareHost(host)
  if (!there || !here) return false
  return there === here || there.endsWith(`.${here}`) || here.endsWith(`.${there}`)
}

/**
 * Returns { answered, best, signs }: the best address at the listed domain, its page, and corporate signs.
 * Pages that landed on another domain give signs only, so a lapsed or sold domain never yields an address.
 * @param {URL} url The site as its listing gives it.
 * @param {(url: string, init: object) => Promise<Response>} [get] The fetch to use.
 */
export async function contactFor(url, get = fetch) {
  let answered = false
  let best = null
  const signs = []
  const host = url.hostname

  const take = (got, rank) => {
    for (const sign of corporateSignsIn(got.html)) if (!signs.includes(sign)) signs.push(sign)
    const found = contactIn(got.html, host, rank)
    if (found && found.score > (best?.score ?? 0)) best = { ...found, source: got.url }
  }

  const home = await page(url.toString(), get)
  if (home) {
    answered = true
    take(home, 1)
  }

  for (const { url: target, rank } of pagesAfter(url, home, host)) {
    // A person on the contact page is the best possible, so stop.
    if (best && best.score >= BEST_WORTH) break
    const got = await page(target, get)
    if (!got) continue
    answered = true
    take(got, rank)
  }

  return { answered, best, signs }
}

async function storedRows(db) {
  const rows = []
  for (let page = 0; page < SWEEP_PAGES; page += 1) {
    const from = page * SWEEP_PAGE
    const { data, error } = await db
      .from('outreach_prospects')
      .select('id, name, trade, website, email, town, stage, skip_reason, business_status')
      .order('created_at', { ascending: true })
      .range(from, from + SWEEP_PAGE - 1)
    if (error) throw new Error(error.message)
    rows.push(...data)
    if (data.length < SWEEP_PAGE) break
  }
  return rows
}

function* chunked(ids) {
  for (let at = 0; at < ids.length; at += SWEEP_CHUNK) yield ids.slice(at, at + SWEEP_CHUNK)
}

/**
 * Re-applies every rule to stored rows. Only rule-written skip reasons are taken back, matched on write
 * so a hand skip made mid-run survives. Rows with an address the sender now refuses go back to 'found' and their
 * drafts are retired, since the sender reuses a draft exactly as written.
 */
async function sweep(db, rows, chains) {
  const byReason = new Map()
  const byTaken = new Map()
  const retakes = []
  for (const row of rows) {
    const held = row.stage === 'skipped'
    if (!held && !SWEEPABLE.has(row.stage)) continue

    const host = hostOf(row.website)
    const towns = chains.get(host)
    const reason = rowRuleOf(row) ?? (towns ? chainDomainReason(host, towns) : null)

    // Skipped rows are only checked for release; rewriting them would bump updated_at every run.
    if (held) {
      if (reason || !rowRuleWrote(row.skip_reason)) continue
      if (!byTaken.has(row.skip_reason)) byTaken.set(row.skip_reason, [])
      byTaken.get(row.skip_reason).push(row.id)
      continue
    }

    if (reason) {
      if (!byReason.has(reason)) byReason.set(reason, [])
      byReason.get(reason).push(row.id)
      continue
    }

    if (row.email && shapeOf(row.email)) retakes.push(row.id)
  }

  let skipped = 0
  for (const [reason, ids] of byReason) {
    for (const chunk of chunked(ids)) {
      const { error } = await db
        .from('outreach_prospects')
        .update({ stage: 'skipped', skip_reason: reason })
        .in('id', chunk)
      if (error) throw new Error(error.message)
      skipped += chunk.length
    }
  }

  let taken = 0
  for (const [reason, ids] of byTaken) {
    for (const chunk of chunked(ids)) {
      // Counts rows actually changed, since either guard can refuse a row.
      const { data, error } = await db
        .from('outreach_prospects')
        .update({ stage: 'found', skip_reason: null })
        .in('id', chunk)
        .eq('stage', 'skipped')
        .eq('skip_reason', reason)
        .select('id')
      if (error) throw new Error(error.message)
      taken += data.length
    }
  }

  let retaken = 0
  for (const chunk of chunked(retakes)) {
    const retired = await db
      .from('outreach_messages')
      .update({ status: 'failed', error: RETIRED })
      .eq('direction', 'outbound')
      .eq('status', 'drafted')
      .in('prospect_id', chunk)
    if (retired.error) throw new Error(retired.error.message)

    const { error } = await db
      .from('outreach_prospects')
      .update({ stage: 'found', email: null, email_source: null, skip_reason: null })
      .in('id', chunk)
    if (error) throw new Error(error.message)
    retaken += chunk.length
  }

  return { skipped, taken, retaken }
}

/** On a platform profile the test inverts: any address not at a platform is the business's own. */
function profileContact(html) {
  let best = null
  for (const email of addressesIn(html, true)) {
    if (platformOf(email.slice(email.indexOf('@') + 1))) continue
    const score = worth(email, 1)
    if (score > (best?.score ?? 0)) best = { email, score }
  }
  return best
}

async function contactOnProfile(url) {
  const got = await page(url.toString())
  if (!got) return null
  const best = profileContact(got.html)
  return best ? { ...best, source: url.toString() } : null
}

/** Cheapest rules run first; only a surviving row costs a fetch. */
async function resolve(prospect, chains) {
  const host = hostOf(prospect.website)

  const rule = rowRuleOf(prospect)
  if (rule) return { stage: 'skipped', skip_reason: rule }

  const url = siteUrl(prospect.website)
  if (!url) {
    // No website on the listing does not mean no site, so likely domains are checked first.
    const hidden = await findSite(prospect)
    if (hidden) {
      return { stage: 'found', site_kind: 'own', website: hidden, skip_reason: null }
    }
    return {
      stage: 'unreachable',
      site_kind: 'none',
      skip_reason: digitsOf(prospect.phone) ? NO_SITE_PHONE : NO_SITE,
    }
  }

  const platform = platformOf(host)
  if (platform) {
    const best = await contactOnProfile(url)
    if (best) {
      return {
        stage: 'enriched',
        site_kind: 'social',
        email: best.email,
        email_source: field(best.source, 2000),
      }
    }
    // A business listed by its profile may still own a site.
    const hidden = await findSite(prospect)
    if (hidden) {
      return { stage: 'found', site_kind: 'own', website: hidden, skip_reason: null }
    }
    return {
      stage: 'unreachable',
      site_kind: 'social',
      skip_reason: `the ${platform} profile links no address`,
    }
  }

  const towns = chains.get(host)
  if (towns) return { stage: 'skipped', skip_reason: chainDomainReason(host, towns) }

  const { answered, best, signs } = await contactFor(url)
  if (signs.length) return { stage: 'skipped', skip_reason: corporateReason(signs) }
  if (best) {
    return {
      stage: 'enriched',
      site_kind: 'own',
      email: best.email,
      email_source: field(best.source, 2000),
    }
  }
  return {
    stage: 'unreachable',
    site_kind: 'own',
    skip_reason: answered ? NO_ADDRESS : NO_ANSWER,
  }
}

/**
 * Puts dead-end rows older than their RETRY_AFTER_DAYS back to 'found'; age keeps it from looping.
 * @param {object} db A service-role client.
 * @param {Date} now The moment the age is measured from.
 * @returns {Promise<number>} How many came back.
 */
async function retryUnreachable(db, now) {
  let taken = 0
  for (const [reason, days] of Object.entries(RETRY_AFTER_DAYS)) {
    if (taken >= RETRY_LIMIT) break
    const before = new Date(now.getTime() - days * 24 * 60 * 60 * 1000).toISOString()
    let asking = db
      .from('outreach_prospects')
      .update({ stage: 'found', skip_reason: null })
      .eq('stage', 'unreachable')
      .eq('skip_reason', reason)
      .is('email', null)
      .lt('updated_at', before)
    if (READ_FROM_A_SITE.has(reason)) asking = asking.not('website', 'is', null)
    const { data, error } = await asking.select('id').limit(RETRY_LIMIT - taken)
    if (error) throw new Error(error.message)
    taken += data?.length ?? 0
  }
  return taken
}

export async function work({ db, counts, now = new Date() }) {
  const stored = await storedRows(db)
  const chains = chainDomainsIn(stored)
  const swept = await sweep(db, stored, chains)
  counts.changed += swept.skipped + swept.taken + swept.retaken

  // Before the batch read, so this run can do the retried work.
  const retried = await retryUnreachable(db, now)
  counts.changed += retried

  const { data: queue, error } = await db
    .from('outreach_prospects')
    .select('id, name, town, trade, website, phone, business_status')
    .eq('stage', 'found')
    .order('created_at', { ascending: true })
    .limit(BATCH)
  if (error) throw new Error(error.message)
  if (!queue.length) return { chains: chains.size, ...swept, retried, queue: 0 }

  const outcomes = await mapWithLimit(queue, CONCURRENCY, async prospect => {
    counts.examined += 1
    return { id: prospect.id, ...(await resolve(prospect, chains)) }
  })

  const tally = { enriched: 0, found: 0, unreachable: 0, skipped: 0 }
  for (const { id, ...update } of outcomes) {
    const written = await db.from('outreach_prospects').update(update).eq('id', id)
    if (written.error) throw new Error(written.error.message)
    counts.changed += 1
    if (update.stage === 'enriched') tally.enriched += 1
    else if (update.stage === 'skipped') tally.skipped += 1
    else if (update.stage === 'found') tally.found += 1
    else tally.unreachable += 1
  }

  return { chains: chains.size, ...swept, retried, queue: queue.length, ...tally }
}

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  await runJob({ request, response, job: 'enrich', work })
}
