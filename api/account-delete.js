import { servedHereOr404 } from '../lib/utils/http/GuardUtility.js'
// Deletes the caller's own account. The id comes from the session, never the body,
// or this would delete anybody. Supabase cascades profile, memberships and recovery codes.

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://gujgtjqqurildqurpffh.supabase.co'
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || ''
const TIMEOUT_MS = 8000

async function call(path, init) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    return await fetch(`${SUPABASE_URL}/auth/v1${path}`, { ...init, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST')
    response.status(405).json({ error: 'POST only' })
    return
  }

  const authorization = request.headers.authorization || ''
  if (!authorization.startsWith('Bearer ')) {
    response.status(401).json({ error: 'not authorized' })
    return
  }

  if (!SERVICE_KEY) {
    response.status(503).json({
      error: 'Your account cannot be closed from here. Get in touch and I will close it for you.',
    })
    return
  }

  try {
    // Identity comes from the auth API, not from anything the caller sends.
    const who = await call('/user', {
      headers: { apikey: SERVICE_KEY, Authorization: authorization },
    })
    if (!who.ok) {
      response.status(401).json({ error: 'That session is no longer valid. Sign in again.' })
      return
    }
    const account = await who.json().catch(() => null)
    if (!account?.id) {
      response.status(401).json({ error: 'That session is no longer valid. Sign in again.' })
      return
    }

    const removed = await call(`/admin/users/${account.id}`, {
      method: 'DELETE',
      headers: {
        apikey: SERVICE_KEY,
        Authorization: `Bearer ${SERVICE_KEY}`,
        'Content-Type': 'application/json',
      },
    })
    if (!removed.ok) {
      // The auth API's error is for the service-key holder; log it and tell the user nothing changed.
      const said = await removed.text().catch(() => '')
      console.error(`account-delete: the auth API answered ${removed.status}`, said.slice(0, 500))
      response.status(502).json({
        error: 'Your account has not been closed and nothing on it has changed. Try again shortly.',
      })
      return
    }

    response.setHeader('Cache-Control', 'private, no-store')
    response.status(200).json({ ok: true })
  } catch {
    response.status(502).json({ error: 'The account service did not answer. Try again shortly.' })
  }
}
