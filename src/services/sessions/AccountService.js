import { faultFromResponse } from '../../utils/errors/FaultUtility'
import { supabase } from '../supabase/SupabaseService'

/** Each change returns the failure, or null once it is made. */
export async function changeName(userId, name) {
  const { error } = await supabase.auth.updateUser({ data: { full_name: name } })
  if (error || !userId) return error
  // The console's own reads join on the profiles row, so it must carry the new name too.
  const { error: unfiled } = await supabase
    .from('profiles')
    .update({ full_name: name })
    .eq('id', userId)
  return unfiled
}

export async function changeEmail(email) {
  const { error } = await supabase.auth.updateUser({ email })
  return error
}

export async function changePassword(password) {
  const { error } = await supabase.auth.updateUser({ password })
  return error
}

/**
 * Deletes the signed-in account. Throws when the service cannot be reached.
 * @param {string} token The session's access token.
 * @returns {Promise<string|null>} why it was refused, in a sentence, or null once it is gone.
 */
export async function deleteAccount(token) {
  const response = await fetch('/api/account-delete', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  })
  if (response.ok) return null
  const payload = await response.json().catch(() => ({}))
  return faultFromResponse(response, payload, 'The account was not deleted. Try again shortly.')
}
