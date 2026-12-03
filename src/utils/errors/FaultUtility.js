/**
 * Turns any failure into one plain sentence for the reader. Known causes get a written sentence,
 * text that already reads as a person's sentence passes through, and anything else is replaced.
 * Per-field validation messages belong under their field, not here.
 */

export const FALLBACK_FAULT = 'That did not go through. Nothing was lost, so try it again.'

const OFFLINE = 'The connection dropped before that finished. Check you are online and try again.'
const SLOW = 'That took too long to answer. Give it a moment and try again.'
const SIGNED_OUT = 'You are not signed in any more. Sign in and try that again.'
const NOT_ALLOWED = 'This account is not allowed to do that.'
const TOO_FAST = 'That is being asked for too quickly. Wait a minute and try again.'
const SERVER =
  'The server had trouble with that. It is not something you did, so try again shortly.'

// Matched in order against the lowercased text, so specific rules sit above general ones.
const KNOWN = [
  // One sentence for wrong address and wrong password, so it never reveals which addresses have accounts.
  [
    /invalid login credentials|invalid_credentials|user not found|user_not_found/,
    'That email and password do not match an account. Check both and try again.',
  ],
  [
    /email not confirmed|email_not_confirmed/,
    'This account still needs confirming. Open the link in the email sent when it was made.',
  ],
  [
    /already (?:been )?registered|user_already_exists|email_exists/,
    'There is already an account on that address.',
  ],
  [/password should be at least|weak_password/, 'That password is too short. Use a longer one.'],
  [
    /new password should be different|same_password/,
    'That is the password already on the account. Choose a different one.',
  ],
  [
    /token has expired|email link is invalid|otp_expired|invalid or has expired/,
    'That link has expired. Ask for a new one and use the newest email.',
  ],
  [
    /invalid.*(totp|one-time password)|mfa_verification_failed/,
    'That code was not accepted. Check the authenticator app and type the six digits showing now.',
  ],
  [
    /unable to validate email address|invalid format/,
    'Enter an email address in the form name@example.com.',
  ],
  [
    /signups not allowed|signup_disabled/,
    'New accounts are closed at the moment. Get in touch and I will open one.',
  ],
  [
    /for security purposes.*after \d+ seconds|over_request_rate_limit/,
    'That was just asked for. Wait a moment and try again.',
  ],
  [
    /email rate limit|over_email_send_rate_limit/,
    'Too many emails have gone to that address just now. Try again in a few minutes.',
  ],
  [/jwt expired|session_not_found|refresh_token|session missing/, SIGNED_OUT],

  [/duplicate key value|unique constraint/, 'That one is already on the list.'],
  [/row-level security|permission denied|insufficient_privilege|pgrst301/, NOT_ALLOWED],
  [
    /violates foreign key|violates check constraint/,
    'That value is not one this field takes. Check it and try again.',
  ],

  [/failed to fetch|networkerror|load failed|err_internet_disconnected|err_network/, OFFLINE],
  [/aborted|timeout|timed out|etimedout|deadline exceeded/, SLOW],

  // A canvas tainted by a cross-origin image.
  [
    /canvas|tainted|cross-origin|securityerror/,
    'That image could not be worked on here. Download it and upload it from your own machine.',
  ],

  [
    /notallowederror|clipboard/,
    'This browser would not take that to the clipboard. Select it and copy it by hand.',
  ],
]

const BY_STATUS = new Map([
  [400, 'That was not accepted as sent. Check what you entered and try again.'],
  [401, SIGNED_OUT],
  [403, NOT_ALLOWED],
  [404, 'That is not there any more.'],
  [408, SLOW],
  [409, 'That has already been done.'],
  [413, 'That file is too large. Try one under the size the page asks for.'],
  [422, 'That was not accepted as sent. Check what you entered and try again.'],
  [429, TOO_FAST],
  [500, SERVER],
  [502, SERVER],
  [503, 'That service is down for a moment. Try again shortly.'],
  [504, SLOW],
])

// Any match means machine text. Kept eager: a false positive only costs a less specific sentence.
const MACHINE = [
  /[{}[\]]/, // JSON, anywhere in it
  /"\s*:/, // a JSON key, even without its braces
  /\n\s*at /, // a stack frame
  /\.(js|jsx|ts|tsx):\d+/, // a source position
  /\b[A-Za-z]*(?:Error|Exception)\b/, // TypeError, AuthApiError, DOMException
  /\b[a-z]+_[a-z_]+\b/, // invalid_grant, over_email_send_rate_limit
  // Capitals count only when long, with a digit, or with an underscore (ETIMEDOUT, PGRST116),
  // so short words like HVAC or LLC in business names still pass.
  /\b[A-Z][A-Z0-9]*_[A-Z0-9_]*\b/,
  /\b[A-Z]{2,}\d/,
  /\b[A-Z]{6,}\b/,
  /\b(?:status|code|errno)\b\s*[:=]/i,
  /\bhttp\/?[\d.]*\s*\d{3}\b/i,
  /\banswered \d{3}\b/i,
  /\b(?:undefined|null|NaN|\[object Object\])\b/,
  /\b(?:lighthouse|supabase|postgrest|psql|axios|fetch\(\)|api key|token)\b/i,
  /\b(?:cross-origin|canvas|CORS|MIME type|deployment|endpoint|payload)\b/i,
  /^\s*\d{3}\b/, // a status where a sentence should start
  /\(\s*\d{3}\s*\)/, // a status in brackets, as in 'could not be read (503).'
  /<\/?[a-z]/i, // markup
]

/** Whether text reads as a sentence a person wrote: no machine marks, 12 to 200 characters, sentence-shaped. */
export function readsAsWritten(text) {
  if (typeof text !== 'string') return false
  const said = text.trim()
  if (said.length < 12 || said.length > 200) return false
  if (MACHINE.some(mark => mark.test(said))) return false
  // A leading digit is allowed for business names like '1st Choice Roofing'.
  if (!/^[A-Z0-9"']/.test(said)) return false
  // Rejects a trailing '!': supabase-js throws `Auth session missing!`, which passes every other test.
  return /[.?]$/.test(said)
}

function textOf(cause) {
  if (!cause) return ''
  if (typeof cause === 'string') return cause
  if (typeof cause !== 'object') return ''
  const held = [cause.message, cause.error_description, cause.error, cause.detail, cause.hint]
  const said = held.find(value => typeof value === 'string' && value.trim())
  // `name` is a last resort, but it tells an abort from a network drop.
  return said || (typeof cause.name === 'string' ? cause.name : '')
}

function statusOf(cause) {
  if (!cause || typeof cause !== 'object') return 0
  const held = [cause.status, cause.statusCode, cause.code]
  const found = held.find(value => Number.isInteger(value) && value >= 400 && value <= 599)
  return found || 0
}

/**
 * One readable sentence for any failure.
 * @param {unknown} cause - Anything at all: an Error, a Supabase error object,
 *   a parsed response body, a string, a status number, or nothing.
 * @param {string} [fallback] - What to say when the cause is unrecognisable.
 * @returns {string} A sentence, always. Never empty, never machine text.
 */
export function faultMessage(cause, fallback = FALLBACK_FAULT) {
  if (Number.isInteger(cause)) return BY_STATUS.get(cause) || fallback

  const said = textOf(cause)
  const lowered = said.toLowerCase()
  const known = said && KNOWN.find(([mark]) => mark.test(lowered))
  if (known) return known[1]

  // A status beats an unreadable message: it is at least true about what happened.
  const status = statusOf(cause)
  if (status && !readsAsWritten(said)) return BY_STATUS.get(status) || fallback

  return readsAsWritten(said) ? said : fallback
}

/**
 * One readable sentence for a refused fetch, from its body or else its status.
 * @param {Response} response - The refused response.
 * @param {unknown} [body] - Its parsed body, if the caller already read it.
 * @param {string} [fallback] - What to say when neither says anything readable.
 */
export function faultFromResponse(response, body, fallback = FALLBACK_FAULT) {
  const said = textOf(body)
  const lowered = said.toLowerCase()
  const known = said && KNOWN.find(([mark]) => mark.test(lowered))
  if (known) return known[1]
  if (readsAsWritten(said)) return said
  return BY_STATUS.get(response?.status) || fallback
}
