/**
 * Whether an address is on the `suppression` list, the do-not-mail list every mail path reads.
 *
 * @param {object} db A service-role client.
 * @param {string} email A lowercased address.
 * @returns {Promise<boolean>}
 */
export async function isSuppressed(db, email) {
  const { data, error } = await db.from('suppression').select('email').eq('email', email).limit(1)
  if (error) throw new Error(error.message)
  return Boolean(data?.length)
}
