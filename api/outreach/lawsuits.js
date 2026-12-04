/**
 * Files businesses sued in federal court over website accessibility in the last two weeks.
 * Shopify stores are filed as skipped; a row already on file is left alone, since it may be further along.
 */

import { promises as dns } from 'node:dns'

import { servedHereOr404 } from '../../lib/utils/http/GuardUtility.js'
import { runJob } from '../../lib/services/outreach/OutreachRuntimeService.js'
import {
  BARE_DOMAIN_TERMS,
  LAWSUIT_SOURCE,
  SHOPIFY_REASON,
  isShopify,
  isShopifyCart,
  isShopifyDns,
  prospectOfSuit,
  siteUrl,
  suitsUrl,
  websiteOfResult,
} from '../../lib/utils/outreach/prospects/LawsuitUtility.js'

/** Required since CourtListener closed anonymous access to the v4 search endpoint. */
const TOKEN = process.env.COURTLISTENER_TOKEN || ''

/** Overlapping two-week windows mean a missed run loses nothing. */
const LOOKBACK_DAYS = 14

/** Twenty suits to a page. */
const PAGES_MAX = 5

/** Capped because each docket costs a search and a page fetch. */
const NEW_PER_RUN = 25

const FETCH_TIMEOUT_MS = 15_000

export const config = { maxDuration: 300 }

async function courtlistener(url) {
  // CourtListener's v4 search endpoint used to answer without a token and no longer does: it refuses
  // an unauthenticated read outright. Saying so here beats five pages of the same refusal.
  if (!TOKEN) {
    throw new Error(
      'courtlistener needs an API token: set COURTLISTENER_TOKEN on the deployment. ' +
        'The v4 search endpoint no longer answers an unauthenticated read.'
    )
  }
  const answer = await fetch(url, {
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    headers: {
      Accept: 'application/json',
      ...(TOKEN ? { Authorization: `Token ${TOKEN}` } : {}),
    },
  })
  if (!answer.ok) {
    const said = (await answer.text().catch(() => '')).slice(0, 200)
    throw new Error(`courtlistener answered ${answer.status} ${said}`.trim())
  }
  return answer.json()
}

async function suitsSince(day) {
  const suits = []
  let url = suitsUrl(day)
  for (let page = 0; url && page < PAGES_MAX; page += 1) {
    const body = await courtlistener(url)
    suits.push(...(body.results ?? []))
    url = body.next ?? null
  }
  return suits
}

async function siteOf(docketId) {
  for (const terms of [undefined, BARE_DOMAIN_TERMS]) {
    const body = await courtlistener(siteUrl(docketId, terms))
    for (const result of body.results ?? []) {
      const site = websiteOfResult(result)
      if (site) return site
    }
  }
  return null
}

/** A failed lookup returns nothing, which reads as not Shopify. */
async function resolved(site) {
  const host = new URL(site).hostname.replace(/^www\./, '')
  const settle = promise => promise.catch(() => [])
  const [cnames, apex, www] = await Promise.all([
    settle(dns.resolveCname(`www.${host}`)),
    settle(dns.resolve4(host)),
    settle(dns.resolve4(`www.${host}`)),
  ])
  return { cnames, addresses: [...apex, ...www] }
}

async function cartOf(site) {
  try {
    const answer = await fetch(new URL('/cart.js', site), {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; TaylorURL)', Accept: 'application/json' },
    })
    return answer.ok ? await answer.text() : null
  } catch {
    return null
  }
}

/** Checked three ways because any one of them can be blocked on its own. */
async function onShopify(site) {
  if (isShopifyDns(await resolved(site))) return true
  if (isShopifyCart(await cartOf(site))) return true
  return isShopify(await homePage(site))
}

async function homePage(site) {
  try {
    const answer = await fetch(site, {
      redirect: 'follow',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; TaylorURL)' },
    })
    return answer.ok ? await answer.text() : null
  } catch {
    return null
  }
}

async function onFile(db, refs) {
  if (!refs.length) return new Set()
  const { data, error } = await db
    .from('outreach_prospects')
    .select('source_ref')
    .eq('source', LAWSUIT_SOURCE)
    .in('source_ref', refs)
  if (error) throw new Error(error.message)
  return new Set(data.map(row => row.source_ref))
}

function dayBefore(now, days) {
  return new Date(now.getTime() - days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
}

export async function work({ db, settings, counts, now = new Date() }) {
  if (!settings.sourcing_enabled) return { skipped: 'sourcing is switched off' }

  const suits = await suitsSince(dayBefore(now, LOOKBACK_DAYS))
  counts.examined += suits.length

  const refs = suits.map(suit => String(suit.docket_id)).filter(Boolean)
  const known = await onFile(db, refs)
  const fresh = suits.filter(suit => suit.docket_id && !known.has(String(suit.docket_id)))

  let filed = 0
  let stores = 0
  let siteless = 0
  const failures = []
  for (const suit of fresh.slice(0, NEW_PER_RUN)) {
    let site
    try {
      site = await siteOf(suit.docket_id)
    } catch (cause) {
      failures.push(`${suit.caseName}: ${cause.message}`)
      continue
    }
    const row = prospectOfSuit(suit, site)
    if (!row) continue
    // No site means enrich has nowhere to find an address; filed anyway so the next run skips it.
    if (!site) {
      row.stage = 'unreachable'
      row.site_kind = 'none'
      siteless += 1
    } else if (await onShopify(site)) {
      row.stage = 'skipped'
      row.skip_reason = SHOPIFY_REASON
      stores += 1
    }

    const { error } = await db
      .from('outreach_prospects')
      .upsert(row, { onConflict: 'source,source_ref', ignoreDuplicates: true })
    if (error) throw new Error(error.message)
    filed += 1
    counts.changed += 1
  }

  if (failures.length && !filed) throw new Error(failures[0])

  const writable = filed - stores - siteless
  return {
    suits: suits.length,
    fresh: fresh.length,
    filed,
    stores,
    siteless,
    note: `Read ${suits.length} website suits from the last ${LOOKBACK_DAYS} days: filed ${filed} new, ${writable} to write to, ${stores} on Shopify, ${siteless} with no site named.`,
    ...(fresh.length > NEW_PER_RUN ? { left: fresh.length - NEW_PER_RUN } : {}),
    ...(failures.length ? { failures: failures.slice(0, 3) } : {}),
  }
}

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  await runJob({ request, response, job: 'lawsuits', work })
}
