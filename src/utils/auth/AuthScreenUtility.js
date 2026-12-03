/**
 * Which auth screen to draw, frozen once sign-in is over so the exit fade doesn't flash the form.
 * `leaving` is a finished sign-in, `waiting` an account not yet read back, `pending` one owing a code.
 * @param {string} current - What is on screen now.
 * @param {{leaving: boolean, waiting: boolean, pending: boolean}} state
 * @returns {string} What to draw.
 */
export function nextScreen(current, { leaving, waiting, pending }) {
  if (leaving) return current
  if (waiting) return 'wait'
  return pending ? 'code' : 'password'
}

/**
 * What the screen after a payment draws. A sign-in in hand keeps waiting until the session is read
 * back (`leaving`), so the password screen never flashes.
 * @param {{settled: boolean, signedIn: boolean, leaving: boolean}} state
 * @returns {'wait'|'password'} What to draw.
 */
export function welcomeScreen({ settled, signedIn, leaving }) {
  if (leaving) return 'wait'
  return !settled || signedIn ? 'wait' : 'password'
}
