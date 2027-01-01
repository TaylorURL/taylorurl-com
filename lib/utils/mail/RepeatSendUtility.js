/**
 * Whether Resend refused a mail because its key already went out with other contents. The first one
 * was sent, so another try would only be refused again.
 * @param {number} status The answer's status.
 * @param {string} said The answer's body.
 * @returns {boolean}
 */
export function alreadySent(status, said) {
  return status === 409 && String(said).includes('invalid_idempotent_request')
}
