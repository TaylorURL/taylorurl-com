/**
 * The two cold-email on/off switches: outreach and new-business letters. GET reads both; POST takes
 * `{ cold, newBusiness }` booleans. Send jobs read `sending_enabled` before every run.
 * The tables block public access, so writes use the service role after an admin check.
 */

import { authorizeAdmin, connect } from '../lib/services/db/DBClientService.js'
import { servedHereOr404 } from '../lib/utils/http/GuardUtility.js'

const SWITCHES = {
  cold: 'outreach_settings',
  newBusiness: 'new_business_settings',
}

const UNREAD = 'The sending switches could not be read. Try again in a moment.'
const UNSAVED = 'That switch could not be saved. Try again in a moment.'

// A missing row means that pipeline sends nothing.
async function read(db) {
  const answers = await Promise.all(
    Object.values(SWITCHES).map(table =>
      db.from(table).select('sending_enabled').eq('id', 1).maybeSingle()
    )
  )
  const failed = answers.find(answer => answer.error)
  if (failed) {
    console.error('outreach-admin: %s', failed.error.message || failed.error)
    return { status: 500, body: { error: UNREAD } }
  }
  const body = {}
  Object.keys(SWITCHES).forEach((name, at) => {
    body[name] = answers[at].data?.sending_enabled === true
  })
  return { status: 200, body }
}

// Only true or false counts; a body with neither is refused, not reported as saved.
async function save(db, body) {
  const asked = Object.keys(SWITCHES).filter(name => typeof body[name] === 'boolean')
  if (!asked.length) {
    return { status: 400, body: { error: 'Say which switch to turn on or off.' } }
  }
  const now = new Date().toISOString()
  for (const name of asked) {
    const saved = await db
      .from(SWITCHES[name])
      .update({ sending_enabled: body[name], updated_at: now })
      .eq('id', 1)
      .select('id')
    if (saved.error) {
      console.error('outreach-admin: %s', saved.error.message || saved.error)
      return { status: 500, body: { error: UNSAVED } }
    }
    if (!saved.data?.length) {
      return { status: 503, body: { error: `The ${SWITCHES[name]} row is missing.` } }
    }
  }
  return read(db)
}

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  const authorization = request.headers.authorization || ''
  if (!authorization.startsWith('Bearer ')) {
    response.status(401).json({ error: 'not authorized' })
    return
  }
  if (request.method !== 'GET' && request.method !== 'POST') {
    response.setHeader('Allow', 'GET, POST')
    response.status(405).json({ error: 'GET or POST only' })
    return
  }

  const connected = connect()
  if (!connected) {
    response.status(500).json({
      error:
        'The outreach endpoint has no database keys. Set SUPABASE_ANON_KEY and ' +
        'SUPABASE_SERVICE_ROLE_KEY on the deployment.',
    })
    return
  }

  response.setHeader('Cache-Control', 'private, no-store')

  try {
    const caller = await authorizeAdmin(connected, authorization)
    if (caller.error) {
      response.status(caller.status).json({ error: caller.error })
      return
    }
    const answer =
      request.method === 'GET'
        ? await read(connected.db)
        : await save(connected.db, request.body ?? {})
    response.status(answer.status).json(answer.body)
  } catch {
    response.status(502).json({ error: 'The outreach endpoint did not answer.' })
  }
}
