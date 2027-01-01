import { supabase } from '../supabase/SupabaseService'
import { askWithLadder } from './SessionReadService'

/** Sends the link that sets a new password. Returns the failure, or null. */
export async function sendRecoveryLink(address) {
  const { error } = await supabase.auth.resetPasswordForEmail(address, {
    redirectTo: `${window.location.origin}/reset-password`,
  })
  return error
}

function recoveryRequest() {
  const fragment = new URLSearchParams(window.location.hash.replace(/^#/, ''))
  const accessToken = fragment.get('access_token')
  const refreshToken = fragment.get('refresh_token')
  if (accessToken && refreshToken) {
    return () =>
      supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken })
  }

  const code = new URLSearchParams(window.location.search).get('code')
  if (code) return () => supabase.auth.exchangeCodeForSession(code)

  // On reload the link is spent but the session is already held.
  return () => supabase.auth.getSession()
}

/**
 * Turn the recovery link's credentials into a session. The client has detectSessionInUrl
 * off, so this reads the query code or fragment tokens itself.
 * @returns {Promise<'ready'|'expired'|'unreachable'>} `unreachable` when the account service never
 *   answered, which says nothing about the link.
 */
export async function adoptRecovery() {
  const { answer, unreachable } = await askWithLadder(recoveryRequest())
  if (unreachable) return 'unreachable'
  return answer?.data?.session ? 'ready' : 'expired'
}
