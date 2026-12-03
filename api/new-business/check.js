/**
 * Cron job: looks for a website for each new business that is due (1, 3, 6 and 10 weeks after it
 * formed, or right after a domain match) and pulls an email and phone from it.
 */

import { servedHereOr404 } from '../../lib/utils/http/GuardUtility.js'
import { mapWithLimit } from '../../lib/services/outreach/OutreachRuntimeService.js'
import { mirror, mirroredStages, phoneRow } from '../../lib/services/new-business/MirrorService.js'
import { runNewBusinessJob } from '../../lib/services/new-business/NewBusinessRuntimeService.js'
import { suppressed } from '../../lib/services/outreach/sending/QueueService.js'
import { checkLead, nextCheckAt } from '../../lib/services/new-business/SiteCheckService.js'

export const config = { maxDuration: 300 }

// Large because most guessed domains fail at DNS in milliseconds.
const BATCH = 300
const CONCURRENCY = 16

// Stops starting new checks with this much of the 300 s limit left.
const STOP_BEFORE_MS = 45_000

const FROM_WATCHER = {
  replied: 'replied',
  unsubscribed: 'unsubscribed',
  bounced: 'bounced',
  undeliverable: 'undeliverable',
}

async function followWatcher(db, counts) {
  const { data, error } = await db
    .from('new_business_leads')
    .select('id, prospect_id')
    .eq('stage', 'contacted')
    .not('prospect_id', 'is', null)
    .limit(1000)
  if (error) throw new Error(error.message)
  const stages = await mirroredStages(
    db,
    data.map(row => row.prospect_id)
  )
  let moved = 0
  for (const row of data) {
    const stage = FROM_WATCHER[stages.get(row.prospect_id)]
    if (!stage) continue
    const { error: written } = await db
      .from('new_business_leads')
      .update({ stage, updated_at: new Date().toISOString() })
      .eq('id', row.id)
    if (written) throw new Error(written.message)
    moved += 1
  }
  counts.changed += moved
  return moved
}

export async function work({ db, counts, now = new Date(), get = fetch, clock = Date.now }) {
  const began = clock()
  const followed = await followWatcher(db, counts)

  const { data: due, error } = await db
    .from('new_business_leads')
    .select('*')
    .eq('stage', 'waiting')
    .lte('next_check_at', now.toISOString())
    .order('next_check_at', { ascending: true })
    .limit(BATCH)
  if (error) throw new Error(error.message)

  const tally = { emailable: 0, phone_only: 0, waiting: 0, gave_up: 0 }
  await mapWithLimit(due, CONCURRENCY, async lead => {
    if (clock() - began > config.maxDuration * 1000 - STOP_BEFORE_MS) return
    counts.examined += 1
    const found = await checkLead(lead, get)
    const at = new Date().toISOString()
    const update = {
      checks: (lead.checks ?? 0) + 1,
      checked_at: at,
      updated_at: at,
      ...(found.website ? { website: found.website, site_found_by: found.found_by } : {}),
      ...(found.phone ? { phone: found.phone } : {}),
    }

    if (found.email) {
      Object.assign(update, {
        stage: 'emailable',
        email: found.email,
        email_source: found.email_source,
      })
      // The call-list row has no email, so the outreach sender never writes to it.
      // Suppressed addresses asked to be left alone, so they are not called either.
      if (found.phone || lead.phone) {
        const held = await suppressed(db, [String(found.email).toLowerCase()])
        if (!held.size) {
          const prospectId = await mirror(db, phoneRow({ ...lead, ...update }))
          update.prospect_id = prospectId
        }
      }
    } else if (found.phone) {
      const prospectId = await mirror(db, phoneRow({ ...lead, ...update }))
      Object.assign(update, { stage: 'phone_only', prospect_id: prospectId })
    } else {
      const next = nextCheckAt(lead.formed_on, now)
      Object.assign(update, next ? { next_check_at: next } : { stage: 'gave_up' })
    }

    const { error: written } = await db.from('new_business_leads').update(update).eq('id', lead.id)
    if (written) throw new Error(written.message)
    counts.changed += 1
    tally[update.stage ?? 'waiting'] += 1
  })

  return {
    due: due.length,
    followed,
    ...tally,
    note: `Checked ${counts.examined} of ${due.length} due: ${tally.emailable} with an email, ${tally.phone_only} with a phone only, ${tally.gave_up} given up.`,
  }
}

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  await runNewBusinessJob({ request, response, job: 'check', work })
}
