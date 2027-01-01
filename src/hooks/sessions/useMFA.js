import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@services/supabase/SupabaseService'
import { faultMessage } from '@utils/errors/FaultUtility'
import {
  clearCodes,
  drawCodes,
  FACTOR_NAME,
  forgetRecovery,
  replaceCodes,
  storeCodes,
  verifyCode,
} from '@services/sessions/MFAService'

/**
 * The settings page's two-factor controls. Enrolling takes a secret, then a correct code; a
 * half-finished enrolment is removed rather than left on the account.
 * @param {{userId: string|null}} options
 * @returns {MFAControls}
 * @typedef {object} MFAControls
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
export function useMFA({ userId }) {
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
      // Codes from an earlier factor go first: a failure here leaves two-factor off, and never on
      // with no codes in hand.
      const uncleared = await clearCodes(userId)
      if (uncleared) {
        setError(
          faultMessage(
            uncleared,
            'The recovery codes could not be prepared, so two-factor authentication is still off. Try again.'
          )
        )
        setBusy(false)
        return false
      }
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
      if (userId) await clearCodes(userId)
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
    const { error: cause, show } = await replaceCodes(userId, fresh)
    if (show) setCodes(fresh)
    if (cause)
      setError(
        faultMessage(
          cause,
          show
            ? 'These codes work, but the old ones may still work too. Save these, then make a new set.'
            : 'A new set of recovery codes could not be made. The old codes still work. Try again.'
        )
      )
    setBusy(false)
    return !cause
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
