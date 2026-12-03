/**
 * Admin-only GET of the preview funnel. The tables have row-level security with no public
 * policy, so they are read with the service role, which never leaves this function.
 */
import { authorizeAdmin, connect } from '../lib/services/db/DBClientService.js'
import { tableMissing } from '../lib/services/db/RowService.js'
import { servedHereOr404 } from '../lib/utils/http/GuardUtility.js'
import { funnelOf } from '../lib/utils/outreach/FunnelUtility.js'
import { readFunnel } from '../lib/services/outreach/FunnelRowService.js'

export const config = { maxDuration: 30 }

const UNREAD = 'The preview results could not be read. Try again in a moment.'

/**
 * Returns the preview funnel plus `complete`, which is false when not every row was read.
 * @param {object} db
 * @param {Date} [now]
 */
export async function answer(db, now = new Date()) {
  const rows = await readFunnel(db)
  return { ...funnelOf(rows, { now }), complete: rows.complete }
}

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  const authorization = request.headers.authorization || ''
  if (!authorization.startsWith('Bearer ')) {
    return response.status(401).json({ error: 'not authorized' })
  }
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET')
    return response.status(405).json({ error: 'GET only' })
  }

  const wired = connect()
  if (!wired) return response.status(503).json({ error: 'The database is not configured here.' })

  response.setHeader('Cache-Control', 'private, no-store')

  try {
    const account = await authorizeAdmin(wired, authorization)
    if (account.status) return response.status(account.status).json({ error: account.error })
    try {
      return response.status(200).json(await answer(wired.db))
    } catch (cause) {
      if (tableMissing(cause)) {
        return response
          .status(503)
          .json({ error: 'The preview tables are not in this database yet.' })
      }
      console.error('previews-admin: %s', cause?.message || cause)
      return response.status(500).json({ error: UNREAD })
    }
  } catch (cause) {
    console.error('previews-admin: %s', cause?.message || cause)
    return response.status(502).json({ error: 'The preview results endpoint did not answer.' })
  }
}
