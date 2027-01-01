import { supabase } from '../supabase/SupabaseService'

/**
 * Signs in with the one-use token a paid checkout hands back.
 * @param {{token: string, type?: string}} found
 * @returns {Promise<boolean>} whether the account is signed in
 */
export async function signInWithToken({ token, type }) {
  const { error } = await supabase.auth.verifyOtp({ token_hash: token, type: type || 'magiclink' })
  return !error
}
