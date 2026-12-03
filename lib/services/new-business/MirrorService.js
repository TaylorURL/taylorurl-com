/**
 * A new business's mirror row in `outreach_prospects`, so the call list and inbox watcher reach it.
 * Rows are 'unreachable' with no address and an unknown reason, so outreach's sender, retry and sweep never touch them.
 */

import { displayName } from '../../utils/new-business/FilingUtility.js'

/** What `outreach_prospects.source` says on a mirrored row. */
export const MIRROR_SOURCE = 'new-business'

/** The reason on a phone-only row, which no retry in outreach reads. */
export const PHONE_ONLY_REASON = 'New business with a phone number and no email address'

/** The reason on a row for a company with an address too, waiting for its letter; no retry reads it either. */
export const CALL_FIRST_REASON = 'New business with a phone number, not yet written to'

/** The columns every mirrored row carries, whatever its stage. */
function base(lead) {
  return {
    source: MIRROR_SOURCE,
    source_ref: lead.taxpayer_number,
    name: displayName(lead.name) || lead.name,
    address: [lead.address, lead.city, lead.state, lead.zip].filter(Boolean).join(', ') || null,
    town: lead.city ? displayName(lead.city) : null,
    website: lead.website ?? null,
    phone: lead.phone ?? null,
  }
}

/** The row for a company that can only be rung. */
export function phoneOnlyRow(lead) {
  // The call list only takes 'none', which is true here: there is no address to write to.
  return {
    ...base(lead),
    site_kind: 'none',
    email: null,
    stage: 'unreachable',
    skip_reason: PHONE_ONLY_REASON,
  }
}

/**
 * The row for a company with an address and a number, not yet written to.
 * The address stays off: the outreach sender writes to any 'unreachable' row that has one.
 */
export function callFirstRow(lead) {
  return {
    ...base(lead),
    site_kind: 'own',
    email: null,
    stage: 'unreachable',
    skip_reason: CALL_FIRST_REASON,
  }
}

/** The row a company with a phone number is mirrored as when its number is found. */
export function phoneRow(lead) {
  return lead.email ? callFirstRow(lead) : phoneOnlyRow(lead)
}

/** The row for a company that has been written to. */
export function contactedRow(lead, sentAt) {
  return {
    ...base(lead),
    site_kind: 'own',
    email: lead.email,
    stage: 'contacted',
    contacted_at: sentAt,
    step: 1,
    next_due_at: null,
    skip_reason: null,
  }
}

/** Writes a mirror row, and hands back its id. */
export async function mirror(db, row) {
  const { data, error } = await db
    .from('outreach_prospects')
    .upsert(row, { onConflict: 'source,source_ref' })
    .select('id')
    .single()
  if (error) throw new Error(error.message)
  return data.id
}

/** Carries a stop onto the mirror row, so a suppressed company is not rung either. */
export async function stopMirror(db, prospectId, stage = 'unsubscribed') {
  if (!prospectId) return
  const { error } = await db.from('outreach_prospects').update({ stage }).eq('id', prospectId)
  if (error) throw new Error(error.message)
}

/** The stage of each mirror row, keyed by prospect id. */
export async function mirroredStages(db, prospectIds) {
  if (!prospectIds.length) return new Map()
  const { data, error } = await db
    .from('outreach_prospects')
    .select('id, stage')
    .in('id', prospectIds)
  if (error) throw new Error(error.message)
  return new Map(data.map(row => [row.id, row.stage]))
}
