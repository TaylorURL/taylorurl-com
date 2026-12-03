import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { supabase } from '@services/supabase/SupabaseService'
import { faultMessage } from '@utils/errors/FaultUtility'
import { readSession } from '@services/session/SessionReadService'
import { NO_ANSWER, sessionGate } from '@utils/session/SessionGateUtility'
import { AUTH_EVENT } from '@hooks/session/useSessionGlimpse'
import {
  assurance,
  forgetRecovery,
  redeemRecoveryCode,
  rememberRecovery,
  verifyCode,
} from '@hooks/session/useMfa'

/** Context carrying the session state provided by <SessionProvider>. */
export const SessionContext = createContext(null)

/**
 * The signed-in account, worked out once for the whole page.
 *
 * Nothing here decides what anyone may read. The collector verifies the token
 * and resolves the role on every request; this decides what the page shows —
 * which nav links, which screen, whose name.
 *
 * `checking` is true until the account is fully known, which means both halves
 * of it: the stored session read back, and the question of whether that session
 * still owes a second factor answered. Both are needed before anything may be
 * decided, because a guard cannot tell an account that owes no factor from one
 * whose answer has not arrived yet - and reading the second as the first is
 * what lets a sign-in past the code prompt.
 *
 * `mfaPending` is the second half of a sign-in for an account carrying a
 * verified factor: a password gets the account to aal1, and the code from the
 * authenticator is what carries it to aal2. It means nothing while `checking`
 * is true.
 */
export function useSessionState() {
  const [session, setSession] = useState(null)
  const [reading, setReading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [mfa, setMfa] = useState(NO_ANSWER)
  // A session read that failed rather than answered, and the count that lets
  // the reader ask again. Not the same as having no session: see `readSession`.
  const [unreachable, setUnreachable] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false

    setReading(true)
    // The error half used to be dropped here, so a request that never landed
    // arrived at the guard as `session: null` and signed the reader out. The
    // ladder asks again, and what it cannot answer it reports as unanswered.
    readSession({ ask: () => supabase.auth.getSession() }).then(
      ({ session: found, unreachable: lost }) => {
        if (cancelled) return
        setSession(found)
        setUnreachable(lost)
        setReading(false)
      }
    )

    // Covers the refresh that happens on its own an hour in, and a sign-in or
    // sign-out in another tab, both of which have to reach this page without a
    // reload.
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => {
      if (cancelled) return
      setSession(next)
      // A session arriving by any route answers the question the failed read
      // could not, so the unanswered state does not outlive it.
      if (next) setUnreachable(false)
      // The navigation reads the stored session without loading this client, and
      // a storage event does not fire in the tab that wrote it.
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
    // Supabase answers a wrong address and a wrong password identically, which
    // is the point, and the sentence written for that cause keeps the property:
    // it says the pair does not match, never which half of it.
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

  /** End every session the account holds, on every device, including this one. */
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
      // Verifying issues a token at aal2, and the listener above sets it; this
      // opens the page in the same tick rather than a round trip later. It
      // stays the settled answer for this account, so the token arriving a
      // moment later does not put the question back.
      setMfa({ pending: false, factorId: null, forUser: userId })
      setBusy(false)
      return true
    },
    [mfa.factorId, userId]
  )

  /**
   * Spend a recovery code in place of the authenticator.
   *
   * The account is already signed in at aal1 by the time a code is offered, so
   * a match opens the console for this visit. It does not reach aal2, which
   * only the factor itself can issue, so the visit is what carries it: the
   * redemption is written down where every page reads it, and without that the
   * next page to read the token would send the account straight back here.
   */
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

  /**
   * Read the session again, for a reader looking at the screen that says it
   * could not be read. The ladder is already spent by the time that screen is
   * drawn, so the asking has to come from somewhere, and an outage lasting
   * longer than five seconds leaves this as the only way back in that does not
   * go through the sign-in form for a session that never ended.
   */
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
 * The signed-in account. Must be called within a <SessionProvider>.
 *
 * @returns {{session: object|null, email: string|null, userId: string|null,
 *   checking: boolean, unreachable: boolean, busy: boolean, error: string|null,
 *   mfaPending: boolean, mfaFactorId: string|null,
 *   signIn: (email: string, password: string) => Promise<boolean>,
 *   signOut: () => Promise<void>,
 *   signOutEverywhere: () => Promise<string|null>,
 *   verifyMfa: (code: string) => Promise<boolean>,
 *   redeemRecovery: (code: string) => Promise<boolean>,
 *   clearError: () => void, retryRead: () => void}}
 */
export function useSession() {
  const context = useContext(SessionContext)
  if (!context) throw new Error('useSession must be used within SessionProvider')
  return context
}
