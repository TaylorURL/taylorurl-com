import { supabase } from '../supabase/SupabaseService'

// Supabase owns the TOTP factor. Recovery codes are this project's own, stored only as SHA-256 digests, one use each.

const RECOVERY_CODE_COUNT = 10

// Shown in the account and in the authenticator app's list.
export const FACTOR_NAME = 'Authenticator App'

// Leaves out 0, O, 1 and the letter that looks like 1, which get misread when typed by hand. 32 characters divide 256, so byte % 32 is unbiased.
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
const CODE_LENGTH = 10
const GROUP = 5

const TABLE = 'mfa_recovery_codes'

// A recovery code cannot reach aal2, so this per-tab flag stands in for it until the tab closes.
const RECOVERY_KEY = 'taylorurl:mfa-recovered'

export function rememberRecovery(userId) {
  try {
    window.sessionStorage.setItem(RECOVERY_KEY, userId)
  } catch {
    // Private browsing can refuse the write; the visit then ends at the prompt.
  }
}

// Called on sign-out.
export function forgetRecovery() {
  try {
    window.sessionStorage.removeItem(RECOVERY_KEY)
  } catch {
    // Nothing was stored to remove.
  }
}

function recovered(userId) {
  try {
    return Boolean(userId) && window.sessionStorage.getItem(RECOVERY_KEY) === userId
  } catch {
    return false
  }
}

function normalise(code) {
  return String(code || '')
    .replace(/[^0-9a-z]/gi, '')
    .toUpperCase()
}

// The account id is hashed in, so one account's code never matches another account's row.
async function digest(userId, code) {
  const bytes = new TextEncoder().encode(`${userId}:${normalise(code)}`)
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(hash))
    .map(byte => byte.toString(16).padStart(2, '0'))
    .join('')
}

export function drawCodes() {
  return Array.from({ length: RECOVERY_CODE_COUNT }, () => {
    const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH))
    const drawn = Array.from(bytes, byte => ALPHABET[byte % ALPHABET.length]).join('')
    return `${drawn.slice(0, GROUP)}-${drawn.slice(GROUP)}`
  })
}

/** Removes every recovery code on the account. Returns the failure, or null. */
export async function clearCodes(userId) {
  const { error } = await supabase.from(TABLE).delete().eq('user_id', userId)
  return error
}

/** Saves a set of codes beside whatever is there. Returns the failure, or null. */
export async function storeCodes(userId, codes) {
  const hashes = await Promise.all(codes.map(code => digest(userId, code)))
  const { error } = await supabase
    .from(TABLE)
    .insert(hashes.map(code_hash => ({ user_id: userId, code_hash })))
  return error
}

/**
 * Swaps the account's codes for a new set. The new set is saved before the old one goes, so the
 * account always has codes that work.
 * @param {string} userId
 * @param {string[]} codes
 * @returns {Promise<{error: object|null, show: boolean}>} `show` is whether the new set is the one to
 *   hand out: not while the old codes are known to still work, but yes when that cannot be read,
 *   since the old ones may be gone.
 */
export async function replaceCodes(userId, codes) {
  // Only the codes read here are removed, so two sets made at once cannot remove each other.
  const { data: old, error: unread } = await supabase.from(TABLE).select('id').eq('user_id', userId)
  if (unread) return { error: unread, show: false }

  const unsaved = await storeCodes(userId, codes)
  if (unsaved) return { error: unsaved, show: false }
  if (!old.length) return { error: null, show: true }

  const ids = old.map(row => row.id)
  const { error } = await supabase.from(TABLE).delete().in('id', ids)
  if (!error) return { error: null, show: true }

  // The delete may have gone through with only its answer lost.
  const { data: left, error: unchecked } = await supabase
    .from(TABLE)
    .select('id')
    .in('id', ids)
    .is('used_at', null)
    .limit(1)
  if (unchecked) return { error, show: true }
  return left.length ? { error, show: false } : { error: null, show: true }
}

/**
 * Whether the account still owes a second factor. A recovery code spent this visit counts as answered.
 * Accounts with no factor never owe one.
 * @param {string|null} userId - The account the answer is for.
 * @returns {Promise<{pending: boolean, factorId: string|null}>}
 */
export async function assurance(userId) {
  const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
  if (error || !data) return { pending: false, factorId: null }
  if (data.currentLevel === data.nextLevel || data.nextLevel !== 'aal2') {
    return { pending: false, factorId: null }
  }
  const { data: factors } = await supabase.auth.mfa.listFactors()
  const factor = factors?.totp?.[0] ?? null
  if (!factor) return { pending: false, factorId: null }
  return { pending: !recovered(userId), factorId: factor.id }
}

/**
 * @param {string} factorId
 * @param {string} code
 * @returns {Promise<string|null>} what went wrong, or null once aal2 is held.
 */
export async function verifyCode(factorId, code) {
  const { error } = await supabase.auth.mfa.challengeAndVerify({
    factorId,
    code: normalise(code),
  })
  return error ? error.message : null
}

/**
 * Spends one recovery code. Matching and marking used happen in one update, so a code works only once.
 * @param {string} userId
 * @param {string} code
 * @returns {Promise<boolean>} whether a live code matched
 */
export async function redeemRecoveryCode(userId, code) {
  const hash = await digest(userId, code)
  const { data, error } = await supabase
    .from(TABLE)
    .update({ used_at: new Date().toISOString() })
    .eq('user_id', userId)
    .eq('code_hash', hash)
    .is('used_at', null)
    .select('id')
  return !error && Array.isArray(data) && data.length > 0
}
