/**
 * Re-sends the day's cold mail to STUDIO_INBOX as the businesses saw it, with the
 * open square removed and tracking/unsubscribe tokens set to `copy` so a copy never reports back.
 * Writes nothing, so no queue, cap or ledger counts a copy.
 */

import { bearerOr401, methodsOr405, servedHereOr404 } from '../../lib/utils/http/GuardUtility.js'
import { isScheduler } from '../../lib/utils/http/SchedulerUtility.js'
import { connect } from '../../lib/services/db/DBClientService.js'
import { ownsSchedules } from '../../lib/constants/site/CurrentSiteConstants.js'
import { wait } from '../../lib/utils/time/WaitUtility.js'
import { readAll } from '../../lib/services/db/RowService.js'
import { STUDIO_INBOX } from '../../lib/utils/outreach/OutreachMessageUtility.js'
import { PREVIEW_FIRST_SENDER } from '../../lib/utils/outreach/PreviewUtility.js'
import { dayStartsAt } from '../../lib/utils/outreach/sending/ScheduleUtility.js'
import { envelopeOf, senderFor } from '../../lib/utils/outreach/sending/SenderUtility.js'
import { composeFor } from '../../lib/utils/new-business/NewBusinessEmailUtility.js'
import { deliverProof, readRoster, sender } from './send.js'

export const config = { maxDuration: 300 }

export const INERT = 'copy'

/** A pause between two copies, so the mail server is not handed them at once. */
const SPACING_MS = 1000

const OPEN_SQUARE = /<img\b[^>]*\/api\/outreach\/open\?[^>]*>\n?/g

const scrub = (body, tokens) => {
  if (!body) return body
  let out = body.replace(OPEN_SQUARE, '')
  for (const token of tokens) if (token) out = out.split(token).join(INERT)
  return out
}

/**
 * A stored letter with the open square removed and its tokens made inert.
 * @param {{subject: string, body_text: string, body_html?: string|null}} letter
 * @param {Array<string|null>} tokens The letter's tracking and unsubscribe tokens.
 */
export function copyOf(letter, tokens) {
  return {
    subject: letter.subject,
    text: scrub(letter.body_text, tokens),
    html: scrub(letter.body_html, tokens) || undefined,
  }
}

/**
 * A new-business letter as its copy. Only the plain half is stored, so the HTML is rebuilt
 * from the lead and used only when its plain half matches the stored one exactly.
 * @param {object} row The stored message.
 * @param {object|null} lead The lead it was written to.
 */
export function newBusinessCopyOf(row, lead) {
  const stored = copyOf(row, [lead?.unsub_token])
  if (!lead) return stored
  const again = composeFor({ ...lead, unsub_token: INERT }, new Date(row.sent_at))
  if (again.body_text !== stored.text) return stored
  return { ...stored, html: again.body_html }
}

async function sentSince(db, since) {
  const [outreach, newBusiness] = await Promise.all([
    readAll(() =>
      db
        .from('outreach_messages')
        .select(
          'id, subject, body_text, body_html, from_address, to_address, track_token, variant_id, sent_at, ' +
            'outreach_prospects(unsub_token)',
          { count: 'exact' }
        )
        .eq('direction', 'outbound')
        .eq('status', 'sent')
        .gte('sent_at', since)
        .order('sent_at')
    ),
    readAll(() =>
      db
        .from('new_business_messages')
        .select('id, subject, body_text, to_address, sent_at, ' + 'new_business_leads(*)', {
          count: 'exact',
        })
        .eq('status', 'sent')
        .gte('sent_at', since)
        .order('sent_at')
    ),
  ])
  const letters = [
    ...outreach.rows.map(row => ({ kind: 'outreach', row })),
    ...newBusiness.rows.map(row => ({ kind: 'new-business', row })),
  ]
  return letters.sort((a, b) => a.row.sent_at.localeCompare(b.row.sent_at))
}

/** Preview letters went out under the preview name, chain letters under their address's own. */
function senderOf(letter, roster, studio) {
  if (letter.kind === 'new-business') return { from: envelopeOf(studio) }
  const on = senderFor(roster.senders, letter.row.from_address)
  if (!on) return null
  const named = letter.row.variant_id ? on : { ...on, name: PREVIEW_FIRST_SENDER }
  return { from: envelopeOf(named), sender: on }
}

async function readSettings(db) {
  const { data, error } = await db.from('outreach_settings').select('*').eq('id', 1).maybeSingle()
  if (error) throw new Error(error.message)
  if (!data) throw new Error('outreach_settings holds no row 1')
  return data
}

export async function work({ db, settings, counts }, post = deliverProof) {
  const since = dayStartsAt()
  const letters = await sentSince(db, since)
  counts.examined = letters.length
  if (!letters.length) return { note: 'Nothing was sent today.' }

  const roster = await readRoster(db, settings)
  const studio = sender(settings)
  const missed = []
  for (const [index, letter] of letters.entries()) {
    const via = senderOf(letter, roster, studio)
    if (!via) {
      missed.push(`${letter.row.id}: ${letter.row.from_address} is not on the roster`)
      continue
    }
    const copy =
      letter.kind === 'new-business'
        ? newBusinessCopyOf(letter.row, letter.row.new_business_leads)
        : copyOf(letter.row, [letter.row.track_token, letter.row.outreach_prospects?.unsub_token])
    if (index) await wait(SPACING_MS)
    try {
      await post({ ...via, to: STUDIO_INBOX, ...copy })
      counts.changed += 1
    } catch (cause) {
      missed.push(`${letter.row.id}: ${cause?.message || cause}`)
    }
  }

  const note = `${counts.changed} of ${letters.length} copies went to ${STUDIO_INBOX}.`
  return missed.length ? { note, error: missed.join('\n') } : { note }
}

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  if (!ownsSchedules()) return response.status(204).end()
  const authorization = bearerOr401(request, response)
  if (!authorization) return
  if (!methodsOr405(request, response, ['GET', 'POST'])) return
  if (!isScheduler(authorization)) {
    return response.status(403).json({ error: 'Only the schedule sends the copies.' })
  }
  const connected = connect()
  if (!connected) return response.status(503).json({ error: 'The copies have no database keys.' })

  response.setHeader('Cache-Control', 'private, no-store')
  const counts = { examined: 0, changed: 0 }
  try {
    const settings = await readSettings(connected.db)
    const detail = await work({ db: connected.db, settings, counts })
    if (detail.error) console.error('outreach copies: %s', detail.error)
    console.log('outreach copies: %s', detail.note)
    response.status(200).json({ ...counts, ...detail })
  } catch (cause) {
    const message = cause?.message || String(cause)
    console.error('outreach copies: %s', message)
    response.status(502).json({ ...counts, error: 'the copies did not complete' })
  }
}
