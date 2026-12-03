// The second-factor answer arrives after the session, and that gap is its own state, not "no factor owed".
// `unreachable` means the session read failed: guards must not treat it as signed out.

/** The answer before one has been worked out. `forUser` matches no account. */
export const NO_ANSWER = { pending: false, factorId: null, forUser: undefined }

/**
/**
 * @param {{reading: boolean, userId: string|null, unreachable?: boolean,
 *   mfa: {pending: boolean, factorId: string|null, forUser: string|null|undefined}}} state
 * @returns {{checking: boolean, mfaPending: boolean, mfaFactorId: string|null,
 *   unreachable: boolean}} `mfaPending` and `mfaFactorId` mean nothing while `checking` is true.
 */
export function sessionGate({ reading, userId, unreachable = false, mfa }) {
  // Read failed: nothing to wait for, and not a sign-out either.
  if (unreachable && !userId)
    return { checking: false, mfaPending: false, mfaFactorId: null, unreachable: true }
  // Sign-out clears the session before the old factor answer, so that leftover answer is not waited on.
  if (!userId)
    return { checking: reading, mfaPending: false, mfaFactorId: null, unreachable: false }
  return {
    checking: reading || mfa.forUser !== userId,
    mfaPending: mfa.pending,
    mfaFactorId: mfa.factorId,
    unreachable: false,
  }
}
