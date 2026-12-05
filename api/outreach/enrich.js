/**
 * Decides which businesses are worth writing to, and reads the contact address
 * each of those publishes on its own website.
 *
 * What it does: sweeps the stored rows against the rules, then takes a batch
 * of prospects at stage 'found' and settles each one. A held domain, a
 * business type that cannot buy, a national brand, a chain domain or a name
 * that says the company is too large stops the row at 'skipped' with the rule
 * that stopped it in skip_reason. Everything else has its website fetched and
 * read twice over: for the signs of a company with departments, which stop it
 * the same way, and for an email address. The home page is read first, then
 * /contact, /contact-us and /about. Only an address at the site's own domain
 * counts, since an address at a directory or a social network belongs to
 * somebody else; among those, only a person's own name is taken, and one
 * printed on a contact page beats one printed anywhere else. A department's
 * inbox and the shop's open inbox are no answer at all, so a site that prints
 * nothing but info@ and sales@ is a site with no address on it.
 *
 * The rules live in lib/outreach/exclusions.js beside the reasons they write.
 * Most answer off one row; the domain count needs the whole table, since a
 * franchise only shows itself once its third town has been searched, which is
 * why every run reads the stored rows before it reads its batch. The sweep
 * over those rows applies every row rule, not only the count, so a rule
 * written this week reaches a business enriched last month: a row a rule
 * catches is moved to 'skipped' wherever it had reached, and a row holding an
 * address the sender now refuses is put back to 'found' without it, with its
 * draft retired, so it is read again for a name. Neither touches a row that
 * has already been written to.
 *
 * What it reads: `outreach_prospects` at stage 'found', every stored row's
 * host and town, and the public pages of the websites those rows name. No
 * credentials.
 *
 * A listing pointing at a platform profile is read differently and not
 * discarded. The business owns no site, which makes it the strongest lead on
 * the list rather than a dead one, so the profile is read for a linked address
 * and the domain rule inverts: the address worth having is the one that is not
 * at the platform. Such a row is marked site_kind 'social' and enriched like
 * any other, and from there the audit's queue passes over it and the send job
 * takes it straight from 'enriched'.
 *
 * What it writes: the same rows. An address found sets email, email_source to
 * the page it was printed on, site_kind, and stage 'enriched'. No website
 * listed, a site that does not answer, a site that prints no address of its
 * own, or a profile that links none stops at 'unreachable' with the reason in
 * skip_reason, which is what that stage means: no way left to reach them.
 *
 * What stops it: an empty queue. Each fetch carries its own short timeout and
 * a batch is small, so a slow site costs one row rather than the run.
 */

import { mapWithLimit, runJob } from '../../lib/outreach/runtime.js'
import { field } from '../../lib/db/fields.js'
import {
  bareHost,
  chainDomainReason,
  chainDomainsIn,
  corporateReason,
  corporateSignsIn,
  hostOf,
  platformOf,
  rowRuleOf,
} from '../../lib/outreach/exclusions.js'
import { findSite } from '../../lib/outreach/site-search.js'
import { mailboxKind, shapeOf } from '../../lib/outreach/address.js'

/** Prospects one run reads. */
const BATCH = 8
/** Prospects fetched at once, which bounds a run at four slow sites deep. */
const CONCURRENCY = 4
const FETCH_TIMEOUT_MS = 6000
/** Characters of a page read; an address printed past this is not found. */
const PAGE_LIMIT = 300_000
const EMAIL_MAX = 254

/** Rows the chain count reads at a time. */
const SWEEP_PAGE = 1000
/** Pages it reads before it stops, which is well past the size of the search grid. */
const SWEEP_PAGES = 10
/** Rows one skip writes at a time. */
const SWEEP_CHUNK = 200

// The stages a rule can still catch a row at. A row already written to is
// history and moving it to 'skipped' would say a message was never sent; a row
// that has already stopped has nowhere further to go.
const SWEEPABLE = new Set(['found', 'enriched', 'audited', 'queued'])

/** What a draft retired by the sweep records, so the row reads as retried rather than lost. */
const RETIRED = 'address passed over: the sender no longer writes to it'

export const config = { maxDuration: 120 }

// The pages tried, and what an address printed on each is worth. A contact
// page is where a business puts the address it wants used, so an address found
// there outranks one lifted from a footer.
const PAGES = [
  { path: null, rank: 1 },
  { path: '/contact', rank: 2 },
  { path: '/contact-us', rank: 2 },
  { path: '/about', rank: 1 },
]

const MAILTO = /mailto:([^"'?\s>]+)/gi
const BARE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g

// A retina descriptor in a srcset reads as an address to any pattern that
// takes a word, an at sign and a dotted suffix: logo@2x.png is the shape.
// Nothing ending in a file extension is an address.
const ASSET_ENDING =
  /\.(png|jpe?g|gif|webp|svg|avif|ico|bmp|css|js|json|woff2?|ttf|mp4|webm|pdf|zip)$/i

const USER_AGENT =
  'Mozilla/5.0 (compatible; TaylorURLOutreach/1.0; +https://www.taylorurl.com/contact)'

/** The site as a URL, tolerating a listing that left the scheme off. */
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

/** One page's HTML, or null when the site does not answer with any. */
async function page(url) {
  try {
    const upstream = await fetch(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { Accept: 'text/html,application/xhtml+xml', 'User-Agent': USER_AGENT },
    })
    if (!upstream.ok) return null
    if (!(upstream.headers.get('content-type') || '').includes('text/html')) return null
    return (await upstream.text()).slice(0, PAGE_LIMIT)
  } catch {
    return null
  }
}

/**
 * Every address printed on a page, the ones a link points at first.
 *
 * `linkedOnly` drops the addresses read out of plain text. A profile page on a
 * platform carries scripts, tracking payloads and the platform's own contact
 * details, and a mailto is the one address on such a page that somebody chose
 * to publish.
 */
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

/** Whether an address belongs to the site printing it rather than to a third party. */
function ownDomain(email, host) {
  const domain = email.slice(email.indexOf('@') + 1)
  const site = bareHost(host)
  return domain === site || site.endsWith(`.${domain}`) || domain.endsWith(`.${site}`)
}

/**
 * What one address on one page is worth. Only a person's name is worth
 * anything, and the page decides how much, so a name on a contact page
 * outranks a name on a footer. Zero means it is no answer at all, which is
 * what a machine's box, a department's box and the open inbox all are.
 */
function worth(email, rank) {
  const kind = mailboxKind(email.slice(0, email.indexOf('@')))
  return kind === 'person' ? rank * 10 : 0
}

/** A person on a contact page, which is the most a site can give. */
const BEST_WORTH = 20

/**
 * The best address printed on one page at the site's own domain, or null when
 * it prints none worth having.
 *
 * Exported for the check that reads a page without fetching one.
 */
export function contactIn(html, host, rank) {
  let best = null
  for (const email of addressesIn(html)) {
    if (!ownDomain(email, host)) continue
    const score = worth(email, rank)
    if (score > (best?.score ?? 0)) best = { email, score }
  }
  return best
}

/**
 * The address the site publishes, the page it was printed on, and every sign
 * on the pages read that the business is too large to buy.
 */
async function contactFor(url) {
  let answered = false
  let best = null
  const signs = []

  for (const { path, rank } of PAGES) {
    const target = path ? new URL(path, url.origin).toString() : url.toString()
    const html = await page(target)
    if (html === null) continue
    answered = true

    for (const sign of corporateSignsIn(html)) if (!signs.includes(sign)) signs.push(sign)

    const found = contactIn(html, url.hostname, rank)
    if (found && found.score > (best?.score ?? 0)) best = { ...found, source: target }

    // A person on the contact page is the best this can do, so the remaining
    // pages are not worth the wait.
    if (best && best.score >= BEST_WORTH) break
  }

  return { answered, best, signs }
}

/** What the rules read off every stored prospect, in pages up to the cap. */
async function storedRows(db) {
  const rows = []
  for (let page = 0; page < SWEEP_PAGES; page += 1) {
    const from = page * SWEEP_PAGE
    const { data, error } = await db
      .from('outreach_prospects')
      .select('id, name, trade, website, email, town, stage')
      .order('created_at', { ascending: true })
      .range(from, from + SWEEP_PAGE - 1)
    if (error) throw new Error(error.message)
    rows.push(...data)
    if (data.length < SWEEP_PAGE) break
  }
  return rows
}

/** Ids in chunks, so a rule catching forty rows costs a handful of statements. */
function* chunked(ids) {
  for (let at = 0; at < ids.length; at += SWEEP_CHUNK) yield ids.slice(at, at + SWEEP_CHUNK)
}

/**
 * Applies every rule to every stored row that can still be caught.
 *
 * A row a rule stops is moved to 'skipped' with the rule as its reason. A
 * chain host earns that reading the moment its third town is searched, which
 * is long after the rows in its first towns were enriched and audited, and a
 * rule written by hand reaches rows enriched before it existed the same way.
 *
 * A row the rules pass but whose address the sender would now refuse is put
 * back to 'found' without the address, so the next batch reads its site again
 * for a name. The draft written to the old address is retired at the same
 * time, because the sender reuses a draft as it was written, and a draft to
 * sales@ going out under a person's name is the one outcome the retake exists
 * to prevent.
 *
 * Rows carrying the same outcome are written in one statement per chunk.
 */
async function sweep(db, rows, chains) {
  const byReason = new Map()
  const retakes = []
  for (const row of rows) {
    if (!SWEEPABLE.has(row.stage)) continue

    const host = hostOf(row.website)
    const towns = chains.get(host)
    const reason = rowRuleOf(row) ?? (towns ? chainDomainReason(host, towns) : null)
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

  return { skipped, retaken }
}

/**
 * The address a platform profile links to, which is the business's own mailbox
 * somewhere else.
 *
 * Everywhere else an address counts only at the site's own domain, since an
 * address on somebody else's page belongs to somebody else. On a profile the
 * site's own domain is the platform's, so the test inverts: an address at any
 * platform is the platform's and every other one is the business's.
 */
export function profileContact(html) {
  let best = null
  for (const email of addressesIn(html, true)) {
    if (platformOf(email.slice(email.indexOf('@') + 1))) continue
    const score = worth(email, 1)
    if (score > (best?.score ?? 0)) best = { email, score }
  }
  return best
}

/** That address, once the profile page has been fetched. */
async function contactOnProfile(url) {
  const html = await page(url.toString())
  if (html === null) return null
  const best = profileContact(html)
  return best ? { ...best, source: url.toString() } : null
}

/**
 * What one prospect's row becomes once the rules and its site have been read.
 *
 * The rules run before the fetch, in the order of what they cost. Everything
 * that reads off the row itself goes first, the chain count is a lookup in a
 * map already built, and only a row that survives all of it is worth a
 * request. The site is then read for the signs of a company too large to buy
 * before its address is taken, since an address at such a company is not one
 * to write to.
 */
async function resolve(prospect, chains) {
  const host = hostOf(prospect.website)

  const rule = rowRuleOf(prospect)
  if (rule) return { stage: 'skipped', skip_reason: rule }

  const url = siteUrl(prospect.website)
  if (!url) {
    // A listing with no website field means Google was not told about a site,
    // not that there is none. Saying so to a business whose site is the first
    // result for its own name ends the message at its first sentence, so the
    // claim is checked against the domains a business of that name would hold
    // before it is allowed to stand.
    const hidden = await findSite(prospect)
    if (hidden) {
      return { stage: 'found', site_kind: 'own', website: hidden, skip_reason: null }
    }
    return { stage: 'unreachable', site_kind: 'none', skip_reason: 'no website listed' }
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
    // The profile gave up no address, so the same check runs here: a business
    // whose listing points at a profile may still hold a site of its own, and
    // the opener about having no site is wrong for it.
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
    skip_reason: answered ? 'no address published on the site' : 'the site did not answer',
  }
}

async function work({ db, counts }) {
  const stored = await storedRows(db)
  const chains = chainDomainsIn(stored)
  const swept = await sweep(db, stored, chains)
  counts.changed += swept.skipped + swept.retaken

  const { data: queue, error } = await db
    .from('outreach_prospects')
    .select('id, name, town, trade, website')
    .eq('stage', 'found')
    .order('created_at', { ascending: true })
    .limit(BATCH)
  if (error) throw new Error(error.message)
  if (!queue.length) return { chains: chains.size, ...swept, queue: 0 }

  const outcomes = await mapWithLimit(queue, CONCURRENCY, async prospect => {
    counts.examined += 1
    return { id: prospect.id, ...(await resolve(prospect, chains)) }
  })

  const tally = { enriched: 0, unreachable: 0, skipped: 0 }
  for (const { id, ...update } of outcomes) {
    const written = await db.from('outreach_prospects').update(update).eq('id', id)
    if (written.error) throw new Error(written.error.message)
    counts.changed += 1
    if (update.stage === 'enriched') tally.enriched += 1
    else if (update.stage === 'skipped') tally.skipped += 1
    else tally.unreachable += 1
  }

  return { chains: chains.size, ...swept, queue: queue.length, ...tally }
}

export default async function handler(request, response) {
  await runJob({ request, response, job: 'enrich', work })
}
