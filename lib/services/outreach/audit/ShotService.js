/**
 * Takes a prospect's home page screenshot server-side and stores it. Pointing mail at the screenshot service
 * directly fails: its first render is slow and mail image proxies give up.
 */

import { wait } from '../../../utils/time/WaitUtility.js'

const BUCKET = 'outreach-shots'

// 800 wide is sharp at the 542 it is drawn at. Crop 750 is source viewport height and gives the box's 1.6 ratio.
const SERVICE = 'https://image.thum.io/get/width/800/crop/750/wait/10/'

// The first request for a new URL returns an animated GIF placeholder; the real capture comes on a later request.
const HOLDING_TYPE = 'image/gif'
const RETRIES = 3
const RETRY_WAIT_MS = 4000

// Must stay above the 10 s `wait` in SERVICE, or every render is aborted.
const FETCH_TIMEOUT_MS = 12_000

const ALL_ATTEMPTS_MS = RETRIES * FETCH_TIMEOUT_MS + (RETRIES - 1) * RETRY_WAIT_MS

function shotPath(prospectId) {
  return `${prospectId}.png`
}

/**
 * The public URL of a prospect's stored capture.
 *
 * @param {object} db A Supabase client.
 * @param {string} prospectId The prospect the capture belongs to.
 * @returns {string} An absolute URL.
 */
export function shotUrl(db, prospectId) {
  return db.storage.from(BUCKET).getPublicUrl(shotPath(prospectId)).data.publicUrl
}

/** One request for the capture, or null for a placeholder, refusal or empty body. */
async function capture(get, website, budgetMs) {
  if (budgetMs <= 0) return null

  let response
  try {
    response = await get(`${SERVICE}${website}`, {
      signal: AbortSignal.timeout(Math.min(FETCH_TIMEOUT_MS, budgetMs)),
    })
  } catch {
    return null
  }

  const type = response.headers.get('content-type') || ''
  if (!response.ok || type.startsWith(HOLDING_TYPE)) return null

  const bytes = Buffer.from(await response.arrayBuffer())
  return bytes.length ? bytes : null
}

/**
 * The capture already stored for a prospect, or null. Never asks the service to render.
 *
 * @param {object} db A service-role client.
 * @param {object} prospect Row from `outreach_prospects`.
 * @returns {Promise<string|null>} The capture's public URL, or null.
 */
export async function storedShot(db, prospect) {
  if (!prospect?.id || !prospect?.website) return null
  const path = shotPath(prospect.id)
  const { data: existing } = await db.storage.from(BUCKET).list('', { search: path, limit: 1 })
  return existing?.some(entry => entry.name === path) ? shotUrl(db, prospect.id) : null
}

/**
 * Takes and stores a prospect's home page capture if missing. Null means no usable capture, so the message leaves the picture out.
 *
 * @param {object} db A Supabase client holding the service role.
 * @param {{ id: string, website: string }} prospect The business and its site.
 * @param {{ budgetMs?: number, get?: typeof fetch }} [options] Attempts stop once `budgetMs` is spent.
 * @returns {Promise<string|null>} The stored capture's URL, or null.
 */
export async function ensureShot(db, prospect, { budgetMs = ALL_ATTEMPTS_MS, get = fetch } = {}) {
  if (!prospect?.id || !prospect?.website) return null
  const path = shotPath(prospect.id)

  const stored = await storedShot(db, prospect)
  if (stored) return stored

  const deadline = Date.now() + budgetMs
  const remaining = () => deadline - Date.now()

  for (let attempt = 0; attempt < RETRIES; attempt += 1) {
    // The service renders in the background, so the pause comes before a retry, and only if time remains to make it.
    if (attempt > 0) {
      if (remaining() <= RETRY_WAIT_MS) break
      await wait(RETRY_WAIT_MS)
    }

    const bytes = await capture(get, prospect.website, remaining())
    if (!bytes) continue

    const { error } = await db.storage
      .from(BUCKET)
      .upload(path, bytes, { contentType: 'image/png', upsert: true })
    if (error) return null
    return shotUrl(db, prospect.id)
  }

  return null
}
