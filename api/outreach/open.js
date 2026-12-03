/**
 * Counts a message as opened when its image is fetched. The token is per message, never the
 * unsubscribe token, since it travels in an image URL. Opens are a noisy lower bound: Apple
 * Mail prefetches, Gmail caches, and images-off readers never count.
 */

import { servedHereOr404 } from '../../lib/utils/http/GuardUtility.js'
import { connect } from '../../lib/services/db/DBClientService.js'
import { UUID_PATTERN } from '../../lib/utils/db/FieldUtility.js'
import { shotUrl } from '../../lib/services/outreach/audit/ShotService.js'

// 1x1 transparent GIF for messages with no capture.
const BLANK = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64')

/**
 * An unknown token gets the blank square too, so a guesser learns nothing.
 * @returns {Promise<string|null>} The image to hand on to, or null for the blank.
 */
async function record(db, token) {
  const { data: message, error } = await db
    .from('outreach_messages')
    .select('id, prospect_id, direction, opened_at, open_count')
    .eq('track_token', token)
    .maybeSingle()
  if (error || !message || message.direction !== 'outbound') return null

  const now = new Date().toISOString()
  const written = await db
    .from('outreach_messages')
    .update({
      opened_at: message.opened_at ?? now,
      last_open_at: now,
      open_count: (message.open_count ?? 0) + 1,
    })
    .eq('id', message.id)
  if (written.error) console.error('outreach open: %s', written.error.message)

  const { data: prospect } = await db
    .from('outreach_prospects')
    .select('site_kind, website')
    .eq('id', message.prospect_id)
    .maybeSingle()

  // Businesses with no site of their own are never captured.
  if (!prospect || prospect.site_kind === 'social' || !prospect.website) return null
  return shotUrl(db, message.prospect_id)
}

function blank(response) {
  response.setHeader('Content-Type', 'image/gif')
  response.setHeader('Content-Length', String(BLANK.length))
  response.status(200).send(BLANK)
}

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.setHeader('Allow', 'GET, HEAD')
    response.status(405).json({ error: 'GET or HEAD only' })
    return
  }

  // A cached answer is an open that never gets counted.
  response.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
  response.setHeader('Pragma', 'no-cache')
  response.setHeader('Expires', '0')

  const token = typeof request.query?.t === 'string' ? request.query.t.trim() : ''
  if (!UUID_PATTERN.test(token)) {
    blank(response)
    return
  }

  const connected = connect()
  if (!connected) {
    blank(response)
    return
  }

  let onward = null
  try {
    onward = await record(connected.db, token)
  } catch (cause) {
    console.error('outreach open: %s', cause.message)
  }

  // Redirect, not proxy: proxying would pay for every image's bytes twice.
  if (onward) {
    response.redirect(302, onward)
    return
  }
  blank(response)
}
