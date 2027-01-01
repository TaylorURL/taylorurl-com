export const time = value => (value ? new Date(value).getTime() : 0)

export function who(lead) {
  return lead.business || lead.name || lead.email || lead.phone || 'Unnamed'
}

export function heardAt(lead) {
  return lead.said?.at || lead.last_seen || lead.first_seen
}

export function words(lead) {
  if (lead.said?.text) return lead.said.text
  const note = typeof lead.note === 'string' ? lead.note.trim() : ''
  return note || null
}

/** `contacted_at` is stamped by every answer, so a lead is handled once that is newer than their last message. */
export function handled(lead) {
  const answered = time(lead.contacted_at)
  if (!answered) return false
  return answered >= time(lead.last_seen)
}

export function standing(lead) {
  if (lead.dismissed_at) return 'Not interested'
  if (lead.unsubscribed_at) return 'Unsubscribed'
  if (handled(lead)) return 'Handled'
  return null
}

export const telHref = phone => `tel:${phone.replace(/[^\d+]/g, '')}`
