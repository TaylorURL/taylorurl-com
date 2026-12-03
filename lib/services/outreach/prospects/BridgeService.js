// Files a speed-check visitor as a prospect under every rule other prospects follow; never touches public.subscribers.
// Callers have already shown the visitor a reading, so nothing here throws: every path returns a result object.

import { domainOf, normalise, shapeOf } from '../../../utils/outreach/prospects/AddressUtility.js'
import {
  heldDomainOf,
  heldDomainsLoaded,
  loadHeldDomains,
} from '../../../utils/outreach/prospects/ExclusionUtility.js'
import { bareHost, hostOf } from '../../../utils/outreach/prospects/PlatformUtility.js'
import { ASKED_SOURCE } from '../../../utils/outreach/sending/RankUtility.js'

export const ASKED_EMAIL_SOURCE = 'speed-check'

// Bridged rows carry their reading, so they rest past the audit, as QueueService's homeStage does for scored rows.
const BRIDGED_STAGE = 'audited'

// Stages with no reading yet; any later stage records something that happened and must not move back.
const UNMEASURED_STAGES = new Set(['found', 'enriched', 'unreachable'])

// Second-to-last labels that are a suffix, so acme.co.uk registers the same as acme.com.
const SUFFIX_LABELS = new Set(['co', 'com', 'net', 'org', 'gov', 'edu', 'ac'])

const MATCH_LIMIT = 20

// The registered part of a host, suffix included; a single label comes back whole.
function registrableOf(host) {
  const labels = bareHost(host).split('.').filter(Boolean)
  if (labels.length < 2) return labels.join('.')

  const twoPart = labels.length > 2 && SUFFIX_LABELS.has(labels[labels.length - 2])
  return labels.slice(twoPart ? -3 : -2).join('.')
}

// A check gives no business name, and the name column is required, so the registered label is spelled out.
function nameFromHost(host) {
  const bare = bareHost(host)
  if (!bare) return ''

  const registered = registrableOf(bare).split('.')[0]
  const words = registered.split(/[-_]+/).filter(Boolean)
  if (!words.length) return bare
  return words.map(word => word[0].toUpperCase() + word.slice(1)).join(' ')
}

// An address speaks for a site only at the same registered domain; a free mailbox never does, owner or stranger.
function speaksFor(email, website) {
  const registered = registrableOf(domainOf(email))
  return Boolean(registered) && registered === registrableOf(hostOf(website))
}

function refusalOf(check) {
  if (!check || check.status !== 'done') return 'not_finished'
  if (!Number.isFinite(check.score)) return 'no_reading'
  if (check.suppressed) return 'suppressed'
  if (!normalise(check.email)) return 'no_email'
  return null
}

/**
 * One finished speed check as an outreach_prospects row, or null when it must not become one.
 * No place_id: source_ref (the check id) is the identity, so the sourcing job's conflict key never overwrites it.
 * @param {object} check A row from `public.speed_checks`.
 * @returns {object|null}
 */
export function prospectFromCheck(check) {
  if (refusalOf(check)) return null

  const host = hostOf(check.site) || bareHost(check.host)

  return {
    place_id: null,
    name: nameFromHost(host) || host || normalise(check.email),
    website: check.site,
    email: normalise(check.email),
    email_source: ASKED_EMAIL_SOURCE,
    source: ASKED_SOURCE,
    source_ref: check.id,
    stage: BRIDGED_STAGE,
    site_kind: 'own',
    audit_score: check.score,
    accessibility_score: check.accessibility_score ?? null,
    best_practices_score: check.best_practices_score ?? null,
    seo_score: check.seo_score ?? null,
    audit_raw: check.audit_raw ?? null,
    audit_at: check.finished_at ?? check.created_at ?? null,
  }
}

function scoresFrom(prospect) {
  return {
    audit_score: prospect.audit_score,
    accessibility_score: prospect.accessibility_score,
    best_practices_score: prospect.best_practices_score,
    seo_score: prospect.seo_score,
    audit_raw: prospect.audit_raw,
    audit_at: prospect.audit_at,
  }
}

const MATCH_COLUMNS = 'id, email, website, stage, contacted_at'

async function bridgedAlready(db, checkId) {
  const { data, error } = await db
    .from('outreach_prospects')
    .select('id')
    .eq('source_ref', checkId)
    .limit(1)
  if (error) throw new Error(error.message)
  return data?.[0] ?? null
}

// Address match first, then site; which one matched is returned because a site is public and proves nothing.
// The table stores whole URLs, so the ilike only narrows and hostOf settles the host exactly.
async function matchFor(db, prospect, matchLimit) {
  const { data: byEmail, error: emailError } = await db
    .from('outreach_prospects')
    .select(MATCH_COLUMNS)
    .eq('email', prospect.email)
    .order('created_at', { ascending: true })
    .limit(1)
  if (emailError) throw new Error(emailError.message)
  if (byEmail?.[0]) return { row: byEmail[0], by: 'email' }

  const host = hostOf(prospect.website)
  if (!host) return null

  const { data: bySite, error: siteError } = await db
    .from('outreach_prospects')
    .select(MATCH_COLUMNS)
    .ilike('website', `%${host}%`)
    .order('created_at', { ascending: true })
    .limit(matchLimit)
  if (siteError) throw new Error(siteError.message)

  const row = (bySite ?? []).find(candidate => hostOf(candidate.website) === host)
  return row ? { row, by: 'site' } : null
}

// A contacted row, or a site match the address does not speak for, gets scores only: anything more would
// write a stranger's mailbox onto the business and take the row out of the enricher's 'found' stage.
function patchFor(match, prospect) {
  const patch = scoresFrom(prospect)
  const { row } = match
  if (row.contacted_at) return patch
  if (match.by === 'site' && !speaksFor(prospect.email, row.website)) return patch

  patch.source = prospect.source
  patch.source_ref = prospect.source_ref
  if (UNMEASURED_STAGES.has(row.stage)) patch.stage = BRIDGED_STAGE
  if (!normalise(row.email)) {
    patch.email = prospect.email
    patch.email_source = prospect.email_source
  }
  return patch
}

/**
 * Files a finished speed check as a prospect, or says why it did not. Never throws.
 * Loads the held-domain list when the caller has not, since shapeOf throws without it.
 * @param {object} db A service-role client.
 * @param {object} check A row from `public.speed_checks`.
 * @param {object} [options]
 * @param {number} [options.matchLimit] Rows the site match reads before the exact host comparison.
 * @returns {Promise<{action: 'linked'|'created'|'refused', reason?: string, id?: string}>}
 */
export async function bridge(db, check, options = {}) {
  const matchLimit = options.matchLimit ?? MATCH_LIMIT

  try {
    const refused = refusalOf(check)
    if (refused) return { action: 'refused', reason: refused }

    const prospect = prospectFromCheck(check)

    if (!heldDomainsLoaded() && !(await loadHeldDomains(db))) {
      return { action: 'refused', reason: 'rules_unavailable' }
    }

    const shape = shapeOf(prospect.email)
    if (shape) return { action: 'refused', reason: shape.reason }
    if (heldDomainOf(hostOf(prospect.website))) {
      return { action: 'refused', reason: 'held_host' }
    }

    const already = await bridgedAlready(db, prospect.source_ref)
    if (already) return { action: 'refused', reason: 'already_bridged', id: already.id }

    const match = await matchFor(db, prospect, matchLimit)
    if (match) {
      const { error } = await db
        .from('outreach_prospects')
        .update(patchFor(match, prospect))
        .eq('id', match.row.id)
      if (error) throw new Error(error.message)
      return { action: 'linked', id: match.row.id }
    }

    const { data, error } = await db
      .from('outreach_prospects')
      .insert(prospect)
      .select('id')
      .single()
    if (error) throw new Error(error.message)
    return { action: 'created', id: data.id }
  } catch (cause) {
    console.error('outreach bridge: %s: %s', check?.id ?? 'no check', cause.message)
    return { action: 'refused', reason: 'unavailable' }
  }
}
