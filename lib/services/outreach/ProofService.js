/**
 * The P.S. on a first preview letter that points the owner to the BBB and Trustpilot profiles. Follow-ups get none.
 * Trustpilot is read live: a profile with zero reviews is not named, and a failed read still names it.
 */

import { standing as trustpilotStanding } from '../../../api/trustpilot.js'
import { BBB_PROFILE_URL, bbbAccredited } from '../../../src/constants/reputation/BBBConstants.js'
import { TRUSTPILOT_PROFILE_URL } from '../../../src/constants/reputation/TrustpilotConstants.js'

/** Where a click out of a preview letter says it came from. */
const TAGS = { source: 'preview', medium: 'outreach' }

// One hour matches the Trustpilot endpoint's edge cache; a failed read is retried after five minutes.
const READING_TTL_MS = 60 * 60 * 1000
const PARTIAL_TTL_MS = 5 * 60 * 1000

/**
 * A profile URL with UTM tags added, keeping any query it already has.
 *
 * @param {string} href The profile.
 * @param {string} campaign The letter, as `previewCampaign` names it.
 */
export function taggedProfile(href, campaign) {
  const url = new URL(href)
  url.searchParams.set('utm_source', TAGS.source)
  url.searchParams.set('utm_medium', TAGS.medium)
  if (campaign) url.searchParams.set('utm_campaign', campaign)
  return url.toString()
}

/**
 * The live Trustpilot reading, or null. The endpoint's saved fallback figure is ignored, since it may be stale.
 *
 * @returns {Promise<{rating: number, reviewCount: number} | null>}
 */
async function readTrustpilot(fetchImpl, now) {
  try {
    const answer = await trustpilotStanding({ fetchImpl, now })
    const body = answer?.body
    if (body?.source !== 'trustpilot' || !Number.isInteger(body.reviewCount)) return null
    return { rating: body.rating, reviewCount: body.reviewCount }
  } catch {
    return null
  }
}

/**
 * What the postscript may say, read now. A null `trustpilot` means the endpoint did not answer.
 *
 * @param {{fetchImpl?: typeof fetch, now?: number}} [options]
 * @returns {Promise<{trustpilot: object|null, bbb: boolean, readAt: string}>}
 */
export async function readProof({ fetchImpl = fetch, now = Date.now() } = {}) {
  const trustpilot = await readTrustpilot(fetchImpl, now)
  return { trustpilot, bbb: bbbAccredited(), readAt: new Date(now).toISOString() }
}

let held = null

/**
 * The cached reading letters on this instance use, refreshed at most once an hour.
 *
 * @param {{now?: number}} [options]
 */
export async function proofNow({ now = Date.now() } = {}) {
  if (held && now < held.until) return held.proof
  const proof = await readProof({ now })
  held = { proof, until: now + (proof.trustpilot ? READING_TTL_MS : PARTIAL_TTL_MS) }
  return proof
}

/**
 * The name a draft preview letter's clicks are counted under.
 *
 * @param {number} nth -1 for the first letter, 0 onward for each follow-up.
 * @param {number[]} days The days the follow-ups fall on.
 */
export function previewCampaign(nth, days) {
  return nth < 0 ? 'preview-first' : `preview-first-day-${days[nth]}`
}

/**
 * The postscript as runs of text and links, or null for a follow-up or when there is nothing true to say.
 *
 * @param {{trustpilot: object|null, bbb: boolean}|null|undefined} proof
 *   A reading from `readProof`. Anything falsy leaves the letter without a postscript.
 * @param {{campaign: string, nth?: number}} where The letter, and its place in the thread.
 * @returns {{parts: Array<string|{text: string, href: string}>}|null}
 */
export function proofLine(proof, { campaign, nth = -1 }) {
  if (!proof || nth >= 0) return null
  const link = (text, href) => ({ text, href: taggedProfile(href, campaign) })
  const reviewed = !proof.trustpilot || proof.trustpilot.reviewCount > 0
  const places = []
  if (proof.bbb) places.push(['the ', link('BBB', BBB_PROFILE_URL)])
  if (reviewed) places.push([link('Trustpilot', TRUSTPILOT_PROFILE_URL)])
  if (!places.length) return null
  const parts = ["P.S. If you want to look me up first, I'm on "]
  places.forEach((place, index) => {
    if (index) parts.push(' and ')
    parts.push(...place)
  })
  parts.push('.')
  return { parts: merged(parts) }
}

/** Adjacent runs of text joined, so a renderer meets text, link, text. */
function merged(parts) {
  const out = []
  for (const part of parts) {
    if (typeof part === 'string' && typeof out.at(-1) === 'string') out[out.length - 1] += part
    else out.push(part)
  }
  return out
}
