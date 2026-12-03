/**
 * Which auth screen to draw. Frozen once sign-in is over: the page transition fades whatever
 * was last drawn, so switching screens on the way out flashes the form.
 * @param {string} current - What is on screen now.
 * @param {{leaving: boolean, waiting: boolean, pending: boolean}} state -
 *   `leaving` is a finished sign-in, `waiting` an account not yet read back,
 *   `pending` an account owing a code.
 * @returns {string} What to draw.
 */
export function nextScreen(current, { leaving, waiting, pending }) {
  if (leaving) return current
  if (waiting) return 'wait'
  return pending ? 'code' : 'password'
}

/**
 * What the screen after a payment draws. A sign-in in hand keeps waiting, so the gap before
 * the session is read back never flashes the password screen.
 * @param {{settled: boolean, signedIn: boolean, leaving: boolean}} state -
 *   `settled` is the key spent, whichever way it went; `signedIn` is a session
 *   that came out of it or was already there under the address that paid;
 *   `leaving` is that session fully read back.
 * @returns {'wait'|'password'} What to draw.
 */
export function welcomeScreen({ settled, signedIn, leaving }) {
  if (leaving) return 'wait'
  return !settled || signedIn ? 'wait' : 'password'
}
