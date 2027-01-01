#!/usr/bin/env node
// Checks that FaultUtility turns real machine errors into plain sentences, and that no view or
// component shows a caught error's text directly.  npm run check:faults
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { FALLBACK_FAULT, faultMessage, readsAsWritten } from '../FaultUtility.js'
import { cases, check, finish } from '../../../../scripts/harness/CheckRunnerService.js'
import { filesUnder } from '../../../../scripts/harness/FileReadService.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..')
const FAULTS = path.join(ROOT, 'src/utils/errors/FaultUtility.js')

// Real messages, copied from the services that send them.
const MACHINE_SAID = [
  'The measurement service answered 500. { "error": { "code": 500, "message": "Lighthouse returned error: Something went wrong.", "errors": [',
  'TypeError: Failed to fetch',
  'AuthApiError: Invalid login credentials',
  'duplicate key value violates unique constraint "leads_email_key"',
  'new row violates row-level security policy for table "projects"',
  'PGRST116: JSON object requested, multiple (or no) rows returned',
  'FetchError: request to https://api.stripe.com/v1/checkout/sessions failed, reason: ECONNREFUSED',
  'Error: connect ETIMEDOUT 10.0.0.1:443',
  '500 Internal Server Error',
  '{"error":"invalid_grant","error_description":"Token has expired"}',
  "undefined is not an object (evaluating 'a.b.c')",
  'at Object.<anonymous> (/var/task/api/checkout.js:42:11)',
  'ERR_CONNECTION_REFUSED',
  'over_email_send_rate_limit',
  // Raw faults no reader should see. `Auth session missing!` is caught only by the ban on '!'.
  'Auth session missing!',
  'A DOMException: The operation is insecure.',
  'The canvas has been tainted by cross-origin data.',
  'Account deletion is not configured on this deployment.',
  'The admin endpoint answered 500.',
  'Your project could not be read (503).',
]

for (const said of MACHINE_SAID) {
  const shown = faultMessage(said)
  check(`a reader never sees: ${said.slice(0, 48)}`, shown !== said)
  check(`what replaces it reads as written: ${said.slice(0, 32)}`, readsAsWritten(shown))
}

check('a thrown Error is read', faultMessage(new TypeError('Failed to fetch')).includes('online'))
check(
  'a Supabase error object is read',
  faultMessage({
    message: 'Invalid login credentials',
    code: 'invalid_credentials',
    status: 400,
  }) === faultMessage('Invalid login credentials')
)
check('a parsed body is read', readsAsWritten(faultMessage({ error: 'PGRST301' })))
check('nothing at all still answers', faultMessage(null) === FALLBACK_FAULT)
check(
  'nothing at all with a fallback takes it',
  faultMessage(undefined, 'The build did not save.') === 'The build did not save.'
)

const NAMED = [
  ['Invalid login credentials', /do not match an account/],
  ['Email not confirmed', /still needs confirming/],
  ['A user with this email address has already been registered', /already an account/],
  ['Password should be at least 6 characters.', /too short/],
  ['New password should be different from the old password.', /already on the account/],
  ['Email link is invalid or has expired', /expired/],
  ['For security purposes, you can only request this after 47 seconds.', /Wait a moment/],
  ['Email rate limit exceeded', /few minutes/],
  ['Failed to fetch', /online/],
  ['The operation was aborted due to timeout', /took too long/],
  ['duplicate key value violates unique constraint', /already on the list/],
]

for (const [said, wanted] of NAMED) {
  const shown = faultMessage(said)
  check(`"${said.slice(0, 40)}" gets its own sentence`, wanted.test(shown))
  check(`and that sentence is not the general one: ${said.slice(0, 28)}`, shown !== FALLBACK_FAULT)
}

for (const status of [400, 401, 403, 404, 409, 413, 429, 500, 502, 503, 504]) {
  const shown = faultMessage(status)
  check(`${status} has a sentence`, readsAsWritten(shown) && shown !== FALLBACK_FAULT)
  check(`${status} never shows its own number`, !shown.includes(String(status)))
}

// Must stay identical: different sentences would reveal which addresses have accounts.
check(
  'a missing account and a wrong password are indistinguishable',
  faultMessage('User not found') === faultMessage('Invalid login credentials')
)

check(
  'a status outranks machine text',
  faultMessage({ message: '{"code":429}', status: 429 }) === faultMessage(429)
)

const WRITTEN = [
  'Google could not load that address. Check it opens in a browser.',
  'That address could not be read. Check the spelling and run it again.',
  'Google is rate limiting the measurement. Try again in a few minutes.',
]
for (const said of WRITTEN)
  check(`a written sentence is kept: ${said.slice(0, 32)}`, faultMessage(said) === said)

// Real business names (like HVAC) must not be mistaken for error codes.
const TRADING_NAMES = [
  'Smith HVAC is already on file at the found stage.',
  'ACME Plumbing is already on file at the found stage.',
  '1st Choice Roofing is already on file at the found stage.',
  'Bright & Co is already on file at the found stage.',
]
for (const said of TRADING_NAMES) {
  check(`a business keeps its name: ${said.slice(0, 30)}`, faultMessage(said) === said)
}

const FRAGMENTS = ['Bad Request', 'error', 'FAILED', 'not ok', 'Unauthorized']
for (const said of FRAGMENTS) {
  check(`a fragment is not mistaken for a sentence: ${said}`, !readsAsWritten(said))
}

const source = readFileSync(FAULTS, 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/\/\/[^\n]*/g, '')
const written = [...source.matchAll(/'((?:[^'\\]|\\.)*)'/g)]
  .map(found => found[1].replaceAll("\\'", "'"))
  .filter(said => said.includes(' ') && /[.!?]$/.test(said))

check('the module holds sentences to read back', written.length >= 20)
check(
  'nothing this module says carries an exclamation mark',
  written.every(said => !said.includes('!'))
)
for (const said of written) {
  check(`this module's own words read as written: ${said.slice(0, 40)}`, readsAsWritten(said))
}

// Toasts must sit above --z-modal, or the scrim of a side panel or search hides them.

const tokens = readFileSync(path.join(ROOT, 'src/styles/index.css'), 'utf8')
const layer = name => {
  const found = tokens.match(new RegExp(String.raw`--z-${name}:\s*(\d+)`))
  return found ? Number(found[1]) : NaN
}

const toast = layer('toast')
const modal = layer('modal')
const skip = layer('skip')

check(
  'the layer scale still names a toast, a modal and a skip link',
  [toast, modal, skip].every(Number.isFinite)
)
check(`the toast layer (${toast}) is above the modal layer (${modal})`, toast > modal)
check(`the skip link (${skip}) stays above the toast (${toast})`, skip > toast)

// Calls whose output a reader sees.
const SINKS = [
  'toast',
  'setError',
  'setFault',
  'setErr',
  'addToast',
  'setNotice',
  'setFailed',
  'setStatus',
]

const SAID = String.raw`[A-Za-z_$][\w$]*\??\.(?:message|error|error_description|statusText)\b`

// Catches a caught value passed to a reader-facing call directly or through an object property,
// even across lines. `console.error` is not reader-facing and is left alone.
const TO_SINK = new RegExp(
  String.raw`\b(?:${SINKS.join('|')})\(\s*(?!faultMessage|faultFromResponse)${SAID}`
)
const TO_PROPERTY = new RegExp(
  String.raw`\b(?:value|message|error|fault|detail|text)\s*:\s*(?!faultMessage|faultFromResponse)${SAID}`
)
const READ = /faultMessage|faultFromResponse/
const LOGGED = /console\.(?:error|warn|log|debug|info)\s*\(/

// A length check like `error.message.length < 200` is not a guard: machine text is usually shorter.
const LENGTH_GATE = /\.(?:message|error)\??\.?length\s*(?:&&|<|<=)/

const swept = filesUnder(path.join(ROOT, 'src'), /\.jsx?$/).filter(
  file => !file.includes('/__tests__/')
)
const leaks = []
for (const file of swept) {
  const shown = path.relative(ROOT, file)
  const lines = readFileSync(file, 'utf8').split('\n')
  lines.forEach((line, index) => {
    if (READ.test(line) || LOGGED.test(line)) return
    const why = TO_SINK.test(line)
      ? 'handed to a surface'
      : TO_PROPERTY.test(line)
        ? 'put on a property a surface reads'
        : LENGTH_GATE.test(line)
          ? 'gated on length, which is not a check on content'
          : null
    if (why) leaks.push(`${shown}:${index + 1}  ${why}\n      ${line.trim()}`)
  })
}

check(
  [`${leaks.length} caught values reach a reader unread`, ...leaks].join('\n      '),
  leaks.length === 0
)

check('the sweep read the whole app', swept.length > 200)

await finish({
  hint: 'every failure a reader sees goes through faultMessage in src/utils/errors/FaultUtility.js',
})

console.log(
  `faults: ${cases.length} checks hold — ${MACHINE_SAID.length} real machine messages are all ` +
    `replaced, ${NAMED.length} named causes keep their own sentence, ${written.length} sentences ` +
    `in the module read as written, and ${swept.length} files carry no unread failure`
)
