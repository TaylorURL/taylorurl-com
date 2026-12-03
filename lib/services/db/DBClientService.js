// Database clients for signed-in endpoints, plus the role check. Sessions are verified with the
// publishable key, because the service-role key bypasses row security.

import { createClient } from '@supabase/supabase-js'
import { timedFetch } from '../http/TimedFetchService.js'

const SUPABASE_URL =
  process.env.SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  'https://gujgtjqqurildqurpffh.supabase.co'
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || ''
const ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || ''

let clients = null

/**
 * The two clients, or null when the deployment has no keys (caller answers 503).
 *
 * @returns {{db: object, verifier: object}|null}
 */
export function connect() {
  if (!SERVICE_KEY || !ANON_KEY) return null
  if (!clients) {
    const options = {
      auth: { autoRefreshToken: false, persistSession: false },
      global: { fetch: timedFetch },
    }
    clients = {
      db: createClient(SUPABASE_URL, SERVICE_KEY, options),
      verifier: createClient(SUPABASE_URL, ANON_KEY, options),
    }
  }
  return clients
}

/**
 * Who is asking, from the session they presented.
 *
 * @param {{verifier: object}} clients
 * @param {string} authorization A `Bearer` header.
 * @param {string} [expired] What to say when the session no longer verifies.
 * @returns {Promise<{userId: string, email: string}|{status: number, error: string}>}
 *   An account, or the refusal to answer with.
 */
export async function authorizeAccount({ verifier }, authorization, expired) {
  const jwt = bearer(authorization)
  if (!jwt) return { status: 401, error: expired || 'That session has expired. Sign in again.' }

  const { data, error } = await verifier.auth.getUser(jwt)
  if (error || !data?.user) {
    return { status: 401, error: expired || 'That session has expired. Sign in again.' }
  }
  return { userId: data.user.id, email: data.user.email }
}

/** The token out of a `Bearer` header, or an empty string. */
function bearer(authorization) {
  return String(authorization || '')
    .slice('Bearer '.length)
    .trim()
}

// The account id the token claims, unverified: anyone can write a JWT. Only a
// guess at which row to prefetch, never proof of who is asking.
function subjectOf(jwt) {
  const claims = jwt.split('.')[1]
  if (!claims) return null
  try {
    const stated = JSON.parse(Buffer.from(claims, 'base64url').toString('utf8'))
    return typeof stated?.sub === 'string' && stated.sub ? stated.sub : null
  } catch {
    // A malformed token also fails verification, which refuses it.
    return null
  }
}

/** The role row for one account, carrying the account it was read for. */
function readRole(db, userId) {
  return db
    .from('profiles')
    .select('role')
    .eq('id', userId)
    .maybeSingle()
    .then(answer => ({ ...answer, forUser: userId }))
}

/**
 * Who is asking, refused unless their role is allowed; a missing profile counts as `client`.
 * The role read runs alongside verification and is discarded unless the id is verified.
 * @param {{db: object, verifier: object}} clients
 * @param {string} authorization A `Bearer` header.
 * @param {string[]} allowed The roles that may proceed.
 * @returns {Promise<{userId: string, email: string, role: string}|{status: number, error: string}>}
 */
async function authorizeRole(clients, authorization, allowed) {
  const claimed = subjectOf(bearer(authorization))
  const [account, guessed] = await Promise.all([
    authorizeAccount(clients, authorization),
    claimed ? readRole(clients.db, claimed) : null,
  ])
  if (account.status) return account

  const profile =
    guessed?.forUser === account.userId ? guessed : await readRole(clients.db, account.userId)
  if (profile.error) {
    // An unreadable row means the role is unknown, which is not a yes. The database error goes
    // only to the log, since it describes the site's insides.
    console.error('clients: the role check could not read a profile: %s', profile.error.message)
    return { status: 500, error: 'Your account could not be checked just now. Try again shortly.' }
  }
  const role = profile.data?.role ?? 'client'
  if (!allowed.includes(role)) {
    return { status: 403, error: 'This account is not allowed to do that.' }
  }
  return { ...account, role }
}

/**
 * Who is asking, refused unless they hold the admin role.
 *
 * @param {{db: object, verifier: object}} clients
 * @param {string} authorization A `Bearer` header.
 * @returns {Promise<{userId: string, email: string, role: string}|{status: number, error: string}>}
 */
export function authorizeAdmin(clients, authorization) {
  return authorizeRole(clients, authorization, ['admin'])
}
