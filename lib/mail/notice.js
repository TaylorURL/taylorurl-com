/**
 * A notice to the studio's own inbox.
 *
 * Several things a stranger does on the site are worth a message rather than a
 * row: an enquiry, a reply to a cold message, a speed check left with an
 * address attached, a chat thread that left a way to answer it. Each of them
 * reaches a different place before it reaches a person, so the delivery is
 * written once here and the endpoints decide only what to say.
 *
 * The inbox is the one the enquiry form already delivers into, so a notice
 * lands beside the enquiries rather than in a second place to remember.
 *
 * A notice opens on the same black slab a cold message and an issue of the
 * newsletter open on, drawn from the same mark and the same three lines. An
 * inbox holding two designs is an inbox where the studio's own mail is the
 * half that looks like nobody sent it.
 *
 * Every notice leaves marked urgent. Each one is somebody waiting on an
 * answer, and a message that has to be found is a message found late.
 *
 * A notice is never the record. Whatever produced it is stored before this
 * runs, which is what lets a caller treat a refusal as a missing notification
 * instead of a lost message.
 */

import {
  ACCENT,
  INK,
  INK_FAINT,
  INK_SOFT,
  MONO,
  PAGE,
  SANS,
  escapeHtml,
  eyebrowMark,
  page,
  rule,
} from './frame.js'

const RESEND_ENDPOINT = 'https://api.resend.com/emails'

// Resend accepts a From address only on a domain verified against the account.
const FROM = 'TaylorURL Website <website@taylorurl.com>'

const INBOX = process.env.CONTACT_INBOX || 'trenton@taylorurl.com'

const TIMEOUT_MS = 10000

/**
 * What marks the message urgent where it lands.
 *
 * Four spellings because no two clients read the same one. Outlook and the
 * Microsoft account this inbox runs on take `Importance`, the two `X-` headers
 * are what older Outlook builds and most desktop clients look for, and
 * `Priority` is the one written into the mail standard itself. A client that
 * understands none of them shows an ordinary message.
 */
const URGENT_HEADERS = {
  Importance: 'high',
  Priority: 'urgent',
  'X-Priority': '1 (Highest)',
  'X-MSMail-Priority': 'High',
}

/**
 * What a client shows beside the subject before the message is opened.
 *
 * The rows carry the only facts worth reading at that size, so the first two
 * are what goes there.
 */
function preheader(rows) {
  return rows
    .slice(0, 2)
    .map(([label, value]) => `${label}: ${value}`)
    .join(' · ')
}

/**
 * Which of the studio's own systems is speaking, in the two-sided section head
 * the rest of the mail opens a passage with.
 *
 * An inbox holds every family at once and they read alike at a glance. This is
 * the line that says whether a reply came out of the outreach mailbox or
 * somebody filled in a form, before the subject has been read.
 */
function eyebrow(label) {
  return `<tr><td align="left" style="padding:30px 40px 0 40px;">
    ${eyebrowMark(label)}
  </td></tr>`
}

/**
 * The facts, as a two-column reading rather than a paragraph.
 *
 * The label is set in the mono face at the size the slab's own lines use, so a
 * value that runs long has an edge to run against and the column does not
 * collapse into prose. `white-space:nowrap` on the label is what keeps a
 * two-word label from wrapping and taking the row's height with it.
 */
function readings(rows) {
  const body = rows
    .map(
      ([label, value]) =>
        `<tr>
          <td valign="top" style="padding:0 20px 10px 0;font-family:${MONO};font-size:10px;letter-spacing:0.14em;text-transform:uppercase;line-height:1.9;color:${INK_FAINT};white-space:nowrap;">${escapeHtml(label)}</td>
          <td valign="top" style="padding:0 0 10px 0;font-family:${SANS};font-size:15px;line-height:1.5;color:${INK};">${escapeHtml(value)}</td>
        </tr>`
    )
    .join('')

  return `<tr><td align="left" style="padding:22px 40px 0 40px;">
    <table role="presentation" border="0" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">${body}</table>
  </td></tr>`
}

/**
 * Whatever the notice carries, held apart from the studio's own reading of it.
 *
 * A reply, a transcript and a message off a form are all somebody else's
 * words, and a frame that sets them in the same face as the rows above turns
 * what a stranger wrote into something the studio appears to be saying. The
 * tint and the rule down the left are the whole of the distinction.
 */
function carried(body) {
  if (!body) return ''
  return `<tr><td align="left" style="padding:26px 40px 0 40px;">
    <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;width:100%;background-color:${PAGE};border-left:2px solid ${ACCENT};">
      <tr><td style="padding:18px 20px;font-family:${SANS};font-size:15px;line-height:1.6;color:${INK_SOFT};white-space:pre-wrap;">${escapeHtml(body)}</td></tr>
    </table>
  </td></tr>`
}

/**
 * Where an answer written from here goes.
 *
 * The address is on Reply-To rather than in the body, so a reader looking at
 * the message has no way of telling whether hitting reply reaches the person
 * the notice is about or the domain the notice came from. This is the line
 * that says which. A notice nobody can answer closes on the rule alone.
 */
function closing(replyTo) {
  const said = replyTo
    ? `<p style="margin:20px 0 0 0;font-family:${MONO};font-size:10px;letter-spacing:0.16em;text-transform:uppercase;line-height:1.9;color:${INK_FAINT};">Replying reaches <a href="mailto:${escapeHtml(replyTo)}" style="color:${INK_FAINT};text-decoration:none;">${escapeHtml(replyTo)}</a></p>`
    : ''

  return `<tr><td align="left" style="padding:32px 40px ${replyTo ? '36px' : '16px'} 40px;">
    ${rule()}
    ${said}
  </td></tr>`
}

/** The rows and the body, on the sheet the rest of the studio's mail carries. */
function noticeHtml({ label, heading, rows, body, replyTo }) {
  return page({
    title: heading,
    preheader: preheader(rows),
    content: `${eyebrow(label)}
      <tr><td align="left" style="padding:14px 40px 0 40px;">
        <h1 style="margin:0;font-family:${SANS};font-size:26px;line-height:1.2;font-weight:600;letter-spacing:-0.02em;color:${INK};">${escapeHtml(heading)}</h1>
      </td></tr>
      ${readings(rows)}
      ${carried(body)}
      ${closing(replyTo)}`,
  })
}

/**
 * The same thing as text, for a client that takes the plain half.
 *
 * It keeps the frame's order rather than the frame itself, so the two halves
 * of one notice say the same things in the same sequence and a reader on
 * either side is reading the same message.
 */
function noticeText({ label, heading, rows, body, replyTo }) {
  const lines = [`// ${label.toUpperCase()}`, '', heading, '']
  for (const [name, value] of rows) lines.push(`${name}: ${value}`)
  if (body) lines.push('', body)
  if (replyTo) lines.push('', '--', `Replying reaches ${replyTo}`)
  return lines.join('\n')
}

/**
 * One notice, both halves of it, ready to hand over.
 *
 * An endpoint names what the notice is and what it holds; the frame is decided
 * here. Pairing the two renderers at each caller instead would be the same two
 * lines written out at every endpoint that tells the studio something, and one
 * more place for the halves to drift apart.
 *
 * @param {object} notice
 * @param {string} notice.label Which system is speaking, for the eyebrow.
 * @param {string} notice.subject The subject line, which is also the heading.
 * @param {Array<[string, string]>} notice.rows The facts, label and value.
 * @param {string} [notice.body] Whatever the notice carries in somebody else's
 *   words: a reply, a transcript, a message off a form.
 * @param {string} [notice.replyTo] Where an answer written from the inbox goes.
 * @returns {{subject: string, text: string, html: string, replyTo?: string}}
 */
export function notice({ label, subject, rows, body = '', replyTo }) {
  const drawn = { label, heading: subject, rows, body, replyTo }
  return {
    subject,
    text: noticeText(drawn),
    html: noticeHtml(drawn),
    ...(replyTo ? { replyTo } : {}),
  }
}

/**
 * Hands one notice to Resend.
 *
 * `replyTo` is what makes an answer go to the person the notice is about
 * rather than to the sending domain, so a reply written from the inbox reaches
 * them without the address being copied out of the body by hand.
 *
 * The key travels in the request header and is scrubbed out of anything the
 * endpoint says back, so a refusal quoting the credential reaches no log.
 *
 * @param {object} notice The subject, the two bodies and the reply address.
 * @param {string} key The Resend key.
 */
export async function sendNotice({ subject, text, html, replyTo }, key) {
  if (!key) throw new Error('no resend key')

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const upstream = await fetch(RESEND_ENDPOINT, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: FROM,
        to: [INBOX],
        ...(replyTo ? { reply_to: replyTo } : {}),
        subject,
        text,
        ...(html ? { html } : {}),
        headers: URGENT_HEADERS,
      }),
    })

    if (!upstream.ok) {
      const said = await upstream.text().catch(() => '')
      const detail = said.replaceAll(key, '[redacted]').slice(0, 300)
      throw new Error(`resend returned ${upstream.status} ${detail}`.trim())
    }
  } finally {
    clearTimeout(timer)
  }
}

export { INBOX, URGENT_HEADERS }
