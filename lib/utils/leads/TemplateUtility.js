// Shared by the Inbox page and the endpoint so both agree on what a blank is.
/** Characters. The database checks the same figures. */
export const TEMPLATE_LIMITS = Object.freeze({ subject: 200, body: 5000 })

function firstNameOf(name) {
  if (typeof name !== 'string') return null
  const first = name.trim().split(/\s+/)[0] || ''
  return first || null
}

function placeholderValues(lead = {}) {
  const values = {
    name: lead.name,
    first_name: firstNameOf(lead.name),
    business: lead.business,
    trade: lead.trade,
    town: lead.town,
    website: lead.website,
    email: lead.email,
  }
  const held = {}
  for (const [key, value] of Object.entries(values)) {
    if (typeof value === 'string' && value.trim()) held[key] = value.trim()
  }
  return held
}

/**
 * Fills the blanks the lead can answer; the rest stay as typed so `unfilled` blocks the send.
 * @param {string} text
 * @param {object} lead
 * @returns {string}
 */
export function fillTemplate(text, lead) {
  if (typeof text !== 'string') return ''
  const values = placeholderValues(lead)
  return text.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (whole, key) => values[key] ?? whole)
}

/**
 * Every double-brace blank left, each once; unknown names count too, since they can never be filled.
 * @param {string} text
 * @returns {string[]}
 */
export function unfilled(text) {
  if (typeof text !== 'string') return []
  const found = text.match(/\{\{[^{}]*\}\}/g) || []
  return [...new Set(found.map(token => token.replace(/\s+/g, '')))]
}
