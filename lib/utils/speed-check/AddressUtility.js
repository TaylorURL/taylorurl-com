/**
 * The shape checks the speed check's email field runs, decided without asking the network.
 * The order of the refusals matters: an address is refused for the first rule it breaks.
 */

/** The longest address any mail server accepts, from RFC 5321. */
const ADDRESS_MAX = 254

/** Mailboxes that reach nobody: a machine sends from these and nothing arrives at one. */
const UNREACHABLE_BOXES = new Set([
  'noreply',
  'no-reply',
  'donotreply',
  'do-not-reply',
  'postmaster',
  'mailer-daemon',
  'abuse',
  'bounce',
  'bounces',
  'unsubscribe',
  'root',
])

/** Domains handing out mailboxes that are thrown away within the hour. */
const DISPOSABLE_DOMAINS = new Set([
  '10minutemail.com',
  'discard.email',
  'dispostable.com',
  'fakeinbox.com',
  'getairmail.com',
  'guerrillamail.com',
  'guerrillamail.info',
  'mailcatch.com',
  'maildrop.cc',
  'mailinator.com',
  'mintemail.com',
  'mohmal.com',
  'sharklasers.com',
  'spam4.me',
  'temp-mail.org',
  'tempmail.com',
  'tempmailo.com',
  'throwawaymail.com',
  'trashmail.com',
  'yopmail.com',
  'yopmail.fr',
])

/** The address shape a mail server will route; a domain must carry a label after its last dot. */
const SHAPE = /^[^\s@]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/

/** A domain whose last label is letters, which every mail-carrying suffix is. */
const TLD = /\.[a-z]{2,}$/

/** The address as it is compared and stored: trimmed, lowercased. */
export function normalise(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : ''
}

/** The part after the at sign, or an empty string where there is not one. */
function domainOf(address) {
  const at = address.lastIndexOf('@')
  return at === -1 ? '' : address.slice(at + 1)
}

/** The part before the at sign, with any plus-tag dropped. */
function mailboxOf(address) {
  const at = address.lastIndexOf('@')
  const box = at === -1 ? '' : address.slice(0, at)
  const plus = box.indexOf('+')
  return plus === -1 ? box : box.slice(0, plus)
}

/**
 * Why an address is refused, or null when nothing here refuses it.
 *
 * @param {string} value An address, in any casing.
 * @returns {{verdict: string, reason: 'malformed'|'role_box'|'disposable'}|null}
 */
export function shapeOf(value) {
  const address = normalise(value)
  const refuse = reason => ({ verdict: 'undeliverable', reason })

  if (!address || address.length > ADDRESS_MAX) return refuse('malformed')
  if (!SHAPE.test(address)) return refuse('malformed')

  const domain = domainOf(address)
  if (!TLD.test(domain)) return refuse('malformed')
  if (domain.includes('..')) return refuse('malformed')

  if (UNREACHABLE_BOXES.has(mailboxOf(address))) return refuse('role_box')
  if (DISPOSABLE_DOMAINS.has(domain)) return refuse('disposable')
  return null
}
