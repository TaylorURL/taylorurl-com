// Reply-To names lead.<id>@reply.taylorurl.com so any reply reaches api/lead-reply.js,
// which files it under the lead and forwards it on.
import { UUID_PATTERN } from '../db/FieldUtility.js'
import { usableEmail } from '../../services/leads/LeadRecordService.js'

/** The domain whose mail Resend hands to api/lead-reply.js. */
export const RELAY_DOMAIN = (process.env.LEAD_REPLY_DOMAIN || 'reply.taylorurl.com').toLowerCase()

/** Domains Resend can sign; a From on any other domain lands in spam, so it goes as RELAY_SENDER. */
export const SENDING_DOMAINS = Object.freeze(['taylorurl.com'])
export const RELAY_SENDER = 'website@taylorurl.com'

const LOCAL_PREFIX = 'lead.'
const NAME_LIMIT = 60

// Strips quotes, brackets and line breaks so the name cannot break out or inject a header.
function displayName(value) {
  if (typeof value !== 'string') return null
  const clean = value
    .replace(/[\r\n\t"\\<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, NAME_LIMIT)
  return clean ? `"${clean}"` : null
}

/**
 * @param {{id?: string, name?: string}} lead
 * @returns {string|null} `"Name" <lead.<id>@reply.taylorurl.com>`.
 */
export function relayAddress(lead) {
  const id =
    typeof lead?.id === 'string' && UUID_PATTERN.test(lead.id) ? lead.id.toLowerCase() : null
  if (!id) return null
  const address = `${LOCAL_PREFIX}${id}@${RELAY_DOMAIN}`
  const name = displayName(lead.name)
  return name ? `${name} <${address}>` : address
}

/**
 * Reply-To for a lead notice: the relay when the lead has a row, else the lead's own address.
 * @param {{id?: string, name?: string}|null} lead
 * @param {unknown} fallback The lead's own address.
 * @returns {string|undefined}
 */
export function replyAddressFor(lead, fallback) {
  return relayAddress(lead) || usableEmail(fallback) || undefined
}

/**
 * @param {unknown[]} addresses Every address the message reached.
 * @returns {string|null} The lead's id.
 */
export function leadIdFrom(addresses) {
  if (!Array.isArray(addresses)) return null
  for (const value of addresses) {
    const address = usableEmail(value)
    if (!address) continue
    const at = address.lastIndexOf('@')
    if (address.slice(at + 1) !== RELAY_DOMAIN) continue
    const local = address.slice(0, at)
    if (!local.startsWith(LOCAL_PREFIX)) continue
    const id = local.slice(LOCAL_PREFIX.length)
    if (UUID_PATTERN.test(id)) return id
  }
  return null
}

/**
 * The From display name, or null. Resend sends headers as `{name, value}` pairs or keyed by name; both are read.
 * @param {unknown} headers
 * @returns {string|null}
 */
export function senderNameFrom(headers) {
  let value = null
  if (Array.isArray(headers)) {
    const found = headers.find(entry => String(entry?.name || '').toLowerCase() === 'from')
    value = found?.value ?? null
  } else if (headers && typeof headers === 'object') {
    value = headers.from ?? headers.From ?? null
  }
  if (typeof value !== 'string') return null
  const match = value.match(/^\s*"?([^"<]*?)"?\s*<[^>]+>\s*$/)
  const name = match ? match[1].trim() : ''
  return name || null
}

/**
 * @param {string} sender The address the reply was written from.
 * @param {string|null} name The name on its From line.
 * @returns {string}
 */
export function forwardFrom(sender, name) {
  const domain = sender.slice(sender.lastIndexOf('@') + 1)
  const address = SENDING_DOMAINS.some(own => domain === own || domain.endsWith(`.${own}`))
    ? sender
    : RELAY_SENDER
  const shown = displayName(name) || displayName(sender.slice(0, sender.indexOf('@')))
  return shown ? `${shown} <${address}>` : address
}
