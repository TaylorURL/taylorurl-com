import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { supabase } from '@services/supabase/SupabaseService'
import { faultMessage } from '@utils/errors/FaultUtility'
import { readSession } from '@services/sessions/SessionReadService'
import { NO_ANSWER, sessionGate } from '@utils/sessions/SessionGateUtility'
import { AUTH_EVENT } from '@hooks/sessions/useSessionGlimpse'
import {
  assurance,
  forgetRecovery,
  redeemRecoveryCode,
  rememberRecovery,
  verifyCode,
} from '@services/sessions/MFAService'

export const SessionContext = createContext(null)

// The signed-in account, for display only; the server checks every request. `checking` stays true
// until the second-factor answer is in too, so no guard lets a sign-in skip the code prompt.
export function useSessionState() {
  const [session, setSession] = useState(null)
  const [reading, setReading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [mfa, setMfa] = useState(NO_ANSWER)
  // A failed session read, which is not the same as having no session.
  const [unreachable, setUnreachable] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false

    setReading(true)
    readSession({ ask: () => supabase.auth.getSession() }).then(
      ({ session: found, unreachable: lost }) => {
        if (cancelled) return
        setSession(found)
        setUnreachable(lost)
        setReading(false)
      }
    )

    // Catches the hourly token refresh and sign-ins or sign-outs in other tabs.
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => {
      if (cancelled) return
      setSession(next)
      if (next) setUnreachable(false)
      // The nav reads storage without this client, and storage events skip the tab that wrote them.
      window.dispatchEvent(new Event(AUTH_EVENT))
    })

    return () => {
      cancelled = true
      listener?.subscription?.unsubscribe()
    }
  }, [attempt])

  const token = session?.access_token ?? null
  const userId = session?.user?.id ?? null

  useEffect(() => {
    if (!token) {
      setMfa({ pending: false, factorId: null, forUser: null })
      return undefined
    }
    let cancelled = false
    assurance(userId).then(next => {
      if (cancelled) return
      setMfa({ ...next, forUser: userId })
    })
    return () => {
      cancelled = true
    }
  }, [token, userId])

  const gate = sessionGate({ reading, userId, unreachable, mfa })

  const signIn = useCallback(async (email, password) => {
    setBusy(true)
    setError(null)
    const { error: cause } = await supabase.auth.signInWithPassword({ email, password })
    if (cause) setError(faultMessage(cause, 'That sign-in could not be completed. Try again.'))
    setBusy(false)
    return !cause
  }, [])

  const signOut = useCallback(async () => {
    forgetRecovery()
    await supabase.auth.signOut()
    setSession(null)
    setMfa({ pending: false, factorId: null, forUser: null })
  }, [])

  const signOutEverywhere = useCallback(async () => {
    const { error: cause } = await supabase.auth.signOut({ scope: 'global' })
    if (cause)
      return faultMessage(cause, 'The other sessions could not be ended. Try again in a moment.')
    forgetRecovery()
    setSession(null)
    setMfa({ pending: false, factorId: null, forUser: null })
    return null
  }, [])

  const verifyMfa = useCallback(
    async code => {
      if (!mfa.factorId) return false
      setBusy(true)
      setError(null)
      const cause = await verifyCode(mfa.factorId, code)
      if (cause) {
        setError(faultMessage(cause, 'That code was not accepted. Try the current six digits.'))
        setBusy(false)
        return false
      }
      // Opens the page now instead of waiting for the aal2 token to arrive through the listener.
      setMfa({ pending: false, factorId: null, forUser: userId })
      setBusy(false)
      return true
    },
    [mfa.factorId, userId]
  )

  // A recovery code never reaches aal2, so the redemption is remembered for the tab;
  // without that the next token read would send the account back to the prompt.
  const redeemRecovery = useCallback(
    async code => {
      if (!userId) return false
      setBusy(true)
      setError(null)
      const spent = await redeemRecoveryCode(userId, code)
      if (!spent) {
        setError('That recovery code is not one of yours, or it has been used already.')
        setBusy(false)
        return false
      }
      rememberRecovery(userId)
      setMfa({ pending: false, factorId: null, forUser: userId })
      setBusy(false)
      return true
    },
    [userId]
  )

  const clearError = useCallback(() => setError(null), [])

  // The only way back from the cannot-read screen without signing in again.
  const retryRead = useCallback(() => {
    setUnreachable(false)
    setAttempt(count => count + 1)
  }, [])

  return {
    session,
    email: session?.user?.email ?? null,
    userId,
    checking: gate.checking,
    unreachable: gate.unreachable,
    busy,
    error,
    mfaPending: gate.mfaPending,
    mfaFactorId: gate.mfaFactorId,
    signIn,
    signOut,
    signOutEverywhere,
    verifyMfa,
    redeemRecovery,
    clearError,
    retryRead,
  }
}

/**
 * The signed-in account. Throws outside a <SessionProvider>.
 * @returns {SessionValue}
 * @typedef {object} SessionValue
 * @property {object|null} session
 * @property {string|null} email
 * @property {string|null} userId
 * @property {boolean} checking
 * @property {boolean} unreachable
 * @property {boolean} busy
 * @property {string|null} error
 * @property {boolean} mfaPending
 * @property {string|null} mfaFactorId
 * @property {(email: string, password: string) => Promise<boolean>} signIn
 * @property {() => Promise<void>} signOut
 * @property {() => Promise<string|null>} signOutEverywhere
 * @property {(code: string) => Promise<boolean>} verifyMfa
 * @property {(code: string) => Promise<boolean>} redeemRecovery
 * @property {() => void} clearError
 * @property {() => void} retryRead
 */
export function useSession() {
  const context = useContext(SessionContext)
  if (!context) throw new Error('useSession must be used within SessionProvider')
  return context
}
