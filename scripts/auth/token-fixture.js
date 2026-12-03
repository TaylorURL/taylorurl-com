// A token that names an account but proves nothing, so whatever a check lets through was let
// through by the verifier, never by the token.

/** A token that states an account, signed by nobody. */
export function token(sub) {
  const part = value => Buffer.from(JSON.stringify(value), 'utf8').toString('base64url')
  return `Bearer ${part({ alg: 'HS256' })}.${part({ sub })}.not-a-signature`
}
