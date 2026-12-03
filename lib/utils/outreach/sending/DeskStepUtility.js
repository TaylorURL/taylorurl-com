/**
 * A chain step that is a phone call. It never touches a mail server and spends
 * no sending cap. `call_due_at` is what puts a business with a site on the desk.
 */

/** Room for the line a caller reads, and no room for a paragraph. */
const REASON_MAX = 300

/**
 * The line a caller is given: the chain's sentence about the business, or the chain's name.
 *
 * @param {object} prospect The business's row.
 * @param {object} chain The chain the step belongs to.
 */
export function callReason(prospect, chain) {
  const said = String(prospect?.fault_says ?? '').trim()
  const name = chain?.name ?? 'outreach'
  const line = said ? `${name}: ${said}` : `${name}: the chain asked for a call at this step`
  return line.slice(0, REASON_MAX)
}

/**
 * What a call step writes on the business.
 *
 * @param {number} step Which step of the chain this is.
 * @param {Date} now
 */
export function deskPatch(prospect, chain, step, now = new Date()) {
  const at = now.toISOString()
  return {
    call_due_at: at,
    call_due_chain: chain?.id ?? null,
    call_due_reason: callReason(prospect, chain),
    // The chain moves on whether or not the call is made, so a busy desk never stalls it.
    step,
    next_due_at: null,
    contacted_at: prospect?.contacted_at ?? at,
  }
}

/** The timeline row for a call step, with chain, step and channel so the recap counts it. */
export function deskMessage(prospect, chain, step, letterId, now = new Date()) {
  return {
    prospect_id: prospect.id,
    direction: 'outbound',
    status: 'sent',
    sent_at: now.toISOString(),
    chain: chain?.id ?? null,
    channel: 'call',
    step,
    variant_id: letterId ?? null,
    subject: callReason(prospect, chain),
    payload: { kind: 'call-owed', reason: callReason(prospect, chain) },
  }
}

/**
 * Whether a chain asked for a call and no call has been logged since.
 *
 * @param {object} prospect Carrying `call_due_at` and `called_at`.
 */
export function callOwed(prospect) {
  const due = Date.parse(prospect?.call_due_at ?? '')
  if (!Number.isFinite(due)) return false
  const rung = Date.parse(prospect?.called_at ?? '')
  return !Number.isFinite(rung) || rung < due
}
