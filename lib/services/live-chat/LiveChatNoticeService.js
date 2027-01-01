// Mails the owner about leads, abuse and outages from the chat.

import { createHash } from 'node:crypto'
import { notice, sendNotice } from '../mail/NoticeService.js'
import { contactIn } from '../../utils/live-chat/LiveChatScreenUtility.js'

const RESEND_API_KEY = process.env.RESEND_API_KEY || ''

// Stands in for the table's `notified` flag when the turn could not be recorded.
const MAILED = new Set()

// Whether the notice went. A failed one is logged, never allowed to break the reply.
export async function tell(notice, idempotency = null) {
  if (!RESEND_API_KEY) return false
  try {
    await sendNotice(notice, RESEND_API_KEY, { idempotency })
    return true
  } catch (cause) {
    console.error('live-chat: notifying: %s', cause.message)
    return false
  }
}

/** Names a thread's lead notice, so two turns that both find it due send one. */
export function leadKey(session, { email, phone }) {
  return createHash('sha256')
    .update(JSON.stringify(['chat-lead', session, email || phone]))
    .digest('hex')
}

export function leadNotice({ email, phone, entryPath, transcript, session }) {
  const rows = [
    ['Email', email || 'not given'],
    ['Phone', phone || 'not given'],
    ['Started on', entryPath || 'unknown'],
    ['Thread', session],
  ]
  return notice({
    label: 'Live chat lead',
    subject: `Live chat lead${email ? ` from ${email}` : ''}`,
    rows,
    body: transcript,
    ...(email ? { replyTo: email } : {}),
  })
}

export function abuseNotice({ labels, entryPath, message, session, caller }) {
  const rows = [
    ['Caught', labels.join(', ')],
    ['Started on', entryPath || 'unknown'],
    ['Thread', session || 'none yet'],
    ['Connection', caller || 'not recorded'],
  ]
  return notice({
    label: 'Live chat',
    subject: `Live chat: ${labels.join(', ')} attempt`,
    rows,
    body: message,
  })
}

export function outageNotice(said, host) {
  const rows = [
    ['Service', 'the live chat assistant'],
    ['Reached', host || '(no host configured)'],
  ]
  const body = [
    'The chat widget is answering visitors with the offline message and still taking addresses.',
    '',
    said,
  ].join('\n')
  return notice({
    label: 'Service',
    subject: 'Live chat assistant is not answering',
    rows,
    body,
  })
}

// Once per address for the life of the instance. Returns whether a notice went. `keyed` ties it to
// the thread's own lead notice, so the thread does not send that one as well.
export async function mailUnrecorded(message, { entryPath, transcript, session, keyed = false }) {
  const left = contactIn(message)
  const mark = left.email || left.phone
  if (!mark || MAILED.has(mark)) return false
  MAILED.add(mark)
  const sent = await tell(
    leadNotice({ email: left.email, phone: left.phone, entryPath, transcript, session }),
    keyed ? leadKey(session, left) : null
  )
  if (!sent) MAILED.delete(mark)
  return sent
}
