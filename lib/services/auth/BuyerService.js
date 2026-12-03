/**
 * Opens the account a payment pays for, and records which checkout opened it.
 * Runs from both the webhook and the browser claim, so every step is idempotent.
 * Accounts are made confirmed (the card proved the address) and with no password.
 */

/** What GoTrue says when the address already holds an account. */
function alreadyHeld(error) {
  if (!error) return false
  if (error.code === 'email_exists' || error.code === 'user_already_exists') return true
  return /already (been )?registered|already exists|email_exists/i.test(error.message || '')
}

/**
 * Opens a buyer's account unless the address already has one. An existing
 * account is not an error; `made` says which case happened.
 *
 * @param {object} db A Supabase client holding the service-role key.
 * @param {{email: string, name?: string|null}} buyer
 * @returns {Promise<{made: boolean, error: Error|null}>}
 */
export async function openBuyerAccount(db, { email, name }) {
  const address = String(email || '').trim()
  if (!address) return { made: false, error: new Error('A buyer account needs an address.') }

  // Capped here so both callers store the same name.
  const held = String(name || '')
    .trim()
    .slice(0, 120)
  const { error } = await db.auth.admin.createUser({
    email: address,
    email_confirm: true,
    // The profile trigger reads this.
    user_metadata: held ? { full_name: held } : {},
  })

  if (!error) return { made: true, error: null }
  if (alreadyHeld(error)) return { made: false, error: null }
  return { made: false, error }
}

// Stored on the account, not the project: it is read before any project id is
// known, and before the webhook may have written the project row.
function spentClaims(user) {
  const held = user?.app_metadata?.claimed_checkouts
  return Array.isArray(held) ? held.filter(id => typeof id === 'string') : []
}

/** Whether this checkout's key has been spent already. */
export function claimSpent(user, sessionId) {
  return spentClaims(user).includes(sessionId)
}

// Only guards against a replay within the day; older keys expire on their own first.
const REMEMBERED = 10

/**
 * Marks this checkout's key as used, so the same URL opens nothing twice. Written
 * before the token reaches the browser, since nothing runs after it is redeemed.
 *
 * @returns {Promise<Error|null>} The error, if the write failed.
 */
export async function spendClaim(db, user, sessionId) {
  const kept = [sessionId, ...spentClaims(user).filter(id => id !== sessionId)].slice(0, REMEMBERED)
  const { error } = await db.auth.admin.updateUserById(user.id, {
    app_metadata: { ...(user.app_metadata || {}), claimed_checkouts: kept },
  })
  return error || null
}
