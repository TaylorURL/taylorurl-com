import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@services/supabase/SupabaseService'
import { faultMessage } from '@utils/errors/FaultUtility'

// Supabase owns the TOTP factor. Recovery codes are this project's own, stored only as SHA-256 digests, one use each.

const RECOVERY_CODE_COUNT = 10

// Shown in the account and in the authenticator app's list.
const FACTOR_NAME = 'Authenticator App'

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

function drawCodes() {
  return Array.from({ length: RECOVERY_CODE_COUNT }, () => {
    const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH))
    const drawn = Array.from(bytes, byte => ALPHABET[byte % ALPHABET.length]).join('')
    return `${drawn.slice(0, GROUP)}-${drawn.slice(GROUP)}`
  })
}

async function storeCodes(userId, codes) {
  const hashes = await Promise.all(codes.map(code => digest(userId, code)))
  await supabase.from(TABLE).delete().eq('user_id', userId)
  const { error } = await supabase
    .from(TABLE)
    .insert(hashes.map(code_hash => ({ user_id: userId, code_hash })))
  return error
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

/**
 * The settings page's two-factor controls. Enrolling takes a secret, then a correct code; a
 * half-finished enrolment is removed rather than left on the account.
 * @param {{userId: string|null}} options
 * @returns {MfaControls}
 * @typedef {object} MfaControls
 * @property {object[]} factors
 * @property {boolean} loading
 * @property {boolean} busy
 * @property {string|null} error
 * @property {object|null} enrolment
 * @property {string[]|null} codes
 * @property {() => Promise<void>} begin
 * @property {(code: string) => Promise<boolean>} confirm
 * @property {() => Promise<void>} cancel
 * @property {(factorId: string) => Promise<boolean>} remove
 * @property {() => Promise<boolean>} regenerate
 * @property {() => void} dismissCodes
 * @property {() => void} clearError
 */
export function useMfa({ userId }) {
  const [factors, setFactors] = useState([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [enrolment, setEnrolment] = useState(null)
  const [codes, setCodes] = useState(null)

  const refresh = useCallback(async () => {
    if (!userId) {
      setFactors([])
      setLoading(false)
      return
    }
    const { data, error: cause } = await supabase.auth.mfa.listFactors()
    if (cause)
      setError(faultMessage(cause, 'The two-factor settings could not be read. Reload the page.'))
    setFactors(data?.totp ?? [])
    setLoading(false)
  }, [userId])

  useEffect(() => {
    refresh()
  }, [refresh])

  const dropUnverified = useCallback(async () => {
    const { data } = await supabase.auth.mfa.listFactors()
    const stale = (data?.all ?? []).filter(factor => factor.status !== 'verified')
    await Promise.all(stale.map(factor => supabase.auth.mfa.unenroll({ factorId: factor.id })))
  }, [])

  const begin = useCallback(async () => {
    setBusy(true)
    setError(null)
    await dropUnverified()
    const { data, error: cause } = await supabase.auth.mfa.enroll({
      factorType: 'totp',
      friendlyName: FACTOR_NAME,
    })
    if (cause)
      setError(
        faultMessage(
          cause,
          'Two-factor authentication could not be started. Try again in a moment.'
        )
      )
    else {
      setEnrolment({
        factorId: data.id,
        qr: data.totp.qr_code,
        secret: data.totp.secret,
        uri: data.totp.uri,
      })
    }
    setBusy(false)
  }, [dropUnverified])

  const confirm = useCallback(
    async code => {
      if (!enrolment || !userId) return false
      setBusy(true)
      setError(null)
      const cause = await verifyCode(enrolment.factorId, code)
      if (cause) {
        setError(faultMessage(cause, 'That code was not accepted. Try the current six digits.'))
        setBusy(false)
        return false
      }
      const fresh = drawCodes()
      const stored = await storeCodes(userId, fresh)
      if (stored)
        setError(
          faultMessage(stored, 'The recovery codes could not be saved. Try switching it on again.')
        )
      else setCodes(fresh)
      setEnrolment(null)
      await refresh()
      setBusy(false)
      return !stored
    },
    [enrolment, refresh, userId]
  )

  const cancel = useCallback(async () => {
    if (enrolment) await supabase.auth.mfa.unenroll({ factorId: enrolment.factorId })
    setEnrolment(null)
    setError(null)
  }, [enrolment])

  const remove = useCallback(
    async factorId => {
      setBusy(true)
      setError(null)
      const { error: cause } = await supabase.auth.mfa.unenroll({ factorId })
      if (cause) {
        setError(
          faultMessage(cause, 'Two-factor authentication could not be switched off. Try again.')
        )
        setBusy(false)
        return false
      }
      // Recovery codes are useless without the factor.
      if (userId) await supabase.from(TABLE).delete().eq('user_id', userId)
      forgetRecovery()
      setCodes(null)
      await refresh()
      setBusy(false)
      return true
    },
    [refresh, userId]
  )

  const regenerate = useCallback(async () => {
    if (!userId) return false
    setBusy(true)
    setError(null)
    const fresh = drawCodes()
    const stored = await storeCodes(userId, fresh)
    if (stored)
      setError(faultMessage(stored, 'A new set of recovery codes could not be made. Try again.'))
    else setCodes(fresh)
    setBusy(false)
    return !stored
  }, [userId])

  const dismissCodes = useCallback(() => setCodes(null), [])
  const clearError = useCallback(() => setError(null), [])

  return {
    factors,
    loading,
    busy,
    error,
    enrolment,
    codes,
    begin,
    confirm,
    cancel,
    remove,
    regenerate,
    dismissCodes,
    clearError,
  }
}
