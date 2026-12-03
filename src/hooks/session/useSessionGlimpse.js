import { useCallback, useEffect, useState } from 'react'

// Read straight from supabase-js storage so the nav avoids loading the client (about 58 kB gzipped).
const STORAGE_KEY = 'sb-gujgtjqqurildqurpffh-auth-token'
// Fired by useSession, because storage events do not fire in the tab that made the change.
export const AUTH_EVENT = 'taylorurl:auth'

function read() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const stored = JSON.parse(raw)
    // Only the real client refreshes tokens, so an expired one counts as signed out here.
    if (stored?.expires_at && stored.expires_at * 1000 < Date.now()) return null
    return stored?.access_token ? stored : null
  } catch {
    return null
  }
}

/**
 * Signed-in state and first name for the nav. Display only: browser storage can be edited by anyone.
 * @returns {{signedIn: boolean, firstName: string|null, checking: boolean,
 *   signOut: () => Promise<void>}}
 */
export function useSessionGlimpse() {
  const [stored, setStored] = useState(null)
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    setStored(read())
    setChecking(false)

    const reread = () => setStored(read())
    window.addEventListener('storage', reread)
    window.addEventListener(AUTH_EVENT, reread)
    return () => {
      window.removeEventListener('storage', reread)
      window.removeEventListener(AUTH_EVENT, reread)
    }
  }, [])

  const signOut = useCallback(async () => {
    // Loaded only on sign-out to keep the client off every page.
    const { supabase } = await import('@services/supabase/SupabaseService')
    await supabase.auth.signOut()
    setStored(null)
  }, [])

  const fullName = stored?.user?.user_metadata?.full_name || ''
  return {
    signedIn: Boolean(stored),
    firstName: fullName.trim().split(/\s+/)[0] || null,
    checking,
    signOut,
  }
}
