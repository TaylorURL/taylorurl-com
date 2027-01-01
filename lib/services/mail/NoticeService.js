// Builds and sends urgent notices to the studio inbox. A notice is never the record: the caller
// stores the event first, so a failed send loses only the alert.

import {
  ACCENT,
  INK,
  INK_FAINT,
  INK_SOFT,
  MONO,
  PAGE,
  SANS,
  STUDIO_BRAND,
  eyebrowMark,
  page,
  rule,
} from '../../utils/mail/FrameUtility.js'
import { escapeHtml } from '../../utils/mail/EscapeUtility.js'
import { alreadySent } from '../../utils/mail/RepeatSendUtility.js'

const RESEND_ENDPOINT = 'https://api.resend.com/emails'

// Resend accepts a From address only on a domain verified against the account.
const FROM = 'TaylorURL Website <website@taylorurl.com>'

const INBOX = process.env.CONTACT_INBOX || 'trenton@taylorurl.com'

const TIMEOUT_MS = 10000

// Four spellings because mail clients each read a different one.
const URGENT_HEADERS = {
  Importance: 'high',
  Priority: 'urgent',
  'X-Priority': '1 (Highest)',
  'X-MSMail-Priority': 'High',
}

// The preview line beside the subject shows the first two rows.
function preheader(rows) {
  return rows
    .slice(0, 2)
    .map(([label, value]) => `${label}: ${value}`)
    .join(' · ')
}

function eyebrow(label, accent) {
  return `<tr><td align="left" style="padding:30px 40px 0 40px;">
    ${eyebrowMark(label, accent)}
  </td></tr>`
}

// nowrap keeps a two-word label from wrapping and stretching the row.
function readings(rows) {
  if (rows.length === 0) return ''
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

// The tint and left rule set the sender's words apart from the studio's own rows.
function carried(body, accent) {
  if (!body) return ''
  return `<tr><td align="left" style="padding:26px 40px 0 40px;">
    <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;width:100%;background-color:${PAGE};border-left:2px solid ${accent};">
      <tr><td style="padding:18px 20px;font-family:${SANS};font-size:15px;line-height:1.6;color:${INK_SOFT};white-space:pre-wrap;">${escapeHtml(body)}</td></tr>
    </table>
  </td></tr>`
}

// The link is drawn twice because some clients will not render the button.
function action(link, accent) {
  if (!link || !link.url) return ''
  const href = escapeHtml(link.url)
  return `<tr><td align="left" style="padding:28px 40px 0 40px;">
    <table role="presentation" border="0" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
      <tr><td align="center" bgcolor="${accent}" style="border-radius:4px;">
        <a href="${href}" style="display:inline-block;padding:14px 26px;font-family:${SANS};font-size:15px;font-weight:500;letter-spacing:-0.01em;color:#ffffff;text-decoration:none;">${escapeHtml(link.label)}</a>
      </td></tr>
    </table>
    <p style="margin:14px 0 0 0;font-family:${SANS};font-size:13px;line-height:1.6;word-break:break-all;"><a href="${href}" style="color:${accent};text-decoration:underline;">${href}</a></p>
  </td></tr>`
}

// Says where Reply goes, since the address sits in a header the reader cannot see. A client notice is also signed.
function closing(replyTo, footer) {
  const said = replyTo
    ? `<p style="margin:20px 0 0 0;font-family:${MONO};font-size:10px;letter-spacing:0.16em;text-transform:uppercase;line-height:1.9;color:${INK_FAINT};">Replying reaches <a href="mailto:${escapeHtml(replyTo)}" style="color:${INK_FAINT};text-decoration:none;">${escapeHtml(replyTo)}</a></p>`
    : ''
  const signed = footer
    ? `<p style="margin:${replyTo ? '10px' : '20px'} 0 0 0;font-family:${MONO};font-size:10px;letter-spacing:0.16em;text-transform:uppercase;line-height:1.9;color:${INK_FAINT};">${escapeHtml(footer)}</p>`
    : ''

  return `<tr><td align="left" style="padding:32px 40px ${replyTo || footer ? '36px' : '16px'} 40px;">
    ${rule()}
    ${said}${signed}
  </td></tr>`
}

function noticeHtml({ label, heading, rows, body, replyTo, link, brand }) {
  const accent = brand.accent || ACCENT
  return page({
    title: heading,
    brand,
    preheader: preheader(rows) || body.replace(/\s+/g, ' ').trim().slice(0, 140),
    content: `${eyebrow(label, accent)}
      <tr><td align="left" style="padding:14px 40px 0 40px;">
        <h1 style="margin:0;font-family:${SANS};font-size:26px;line-height:1.2;font-weight:600;letter-spacing:-0.02em;color:${INK};">${escapeHtml(heading)}</h1>
      </td></tr>
      ${readings(rows)}
      ${carried(body, accent)}${action(link, accent)}
      ${closing(replyTo, brand.footer || '')}`,
  })
}

// Same order as the HTML half, so both halves say the same thing.
function noticeText({ label, heading, rows, body, replyTo, link, brand }) {
  const lines = [`// ${label.toUpperCase()}`, '', heading, '']
  for (const [name, value] of rows) lines.push(`${name}: ${value}`)
  if (body) lines.push('', body)
  if (link && link.url) lines.push('', link.label, link.url)
  if (replyTo || brand.footer) lines.push('', '--')
  if (replyTo) lines.push(`Replying reaches ${replyTo}`)
  if (brand.footer) lines.push(brand.footer)
  return lines.join('\n')
}

/**
 * One line, capped. Line breaks are removed because the value reaches the subject and
 * Reply-To header, where a break could inject a header.
 * @param {unknown} value
 * @param {number} limit
 * @returns {string} The field, or an empty string.
 */
export function line(value, limit) {
  if (typeof value !== 'string') return ''
  return value.replace(/\s+/g, ' ').trim().slice(0, limit)
}

/**
 * Multi-line text, capped, with paragraphs kept and stray carriage returns removed.
 *
 * @param {unknown} value
 * @param {number} limit
 * @returns {string} The block, or an empty string.
 */
export function block(value, limit) {
  if (typeof value !== 'string') return ''
  return value.replace(/\r\n?/g, '\n').trim().slice(0, limit)
}

/**
 * Builds both halves of one notice.
 *
 * @param {object} notice
 * @param {string} notice.label Which system is speaking, for the eyebrow.
 * @param {string} notice.subject The subject line, which is also the heading.
 * @param {Array<[string, string]>} [notice.rows] The facts, label and value.
 * @param {string} [notice.body] Text written by someone else, set apart in the frame.
 * @param {string} [notice.replyTo] Where an answer written from the inbox goes.
 * @param {{label: string, url: string}} [notice.link] The one thing the reader is asked to open.
 * @param {object} [notice.brand] Who it is from. Defaults to the studio.
 * @returns {{subject: string, text: string, html: string, replyTo?: string}}
 */
export function notice({
  label,
  subject,
  rows = [],
  body = '',
  replyTo,
  link,
  brand = STUDIO_BRAND,
}) {
  const drawn = { label, heading: subject, rows, body, replyTo, link, brand }
  return {
    subject,
    text: noticeText(drawn),
    html: noticeHtml(drawn),
    ...(replyTo ? { replyTo } : {}),
  }
}

/**
 * Sends one notice through Resend, one call per recipient; throws on a refusal with the key
 * scrubbed from the error.
 * @param {object} notice The subject, the two bodies and the reply address.
 * @param {string} key The Resend key.
 * @param {object} [envelope] Defaults match the studio's own notices.
 * @param {string} [envelope.from] The sending identity.
 * @param {string[]} [envelope.to] The recipients of this one call.
 * @param {boolean} [envelope.urgent] Whether the urgent headers ride along.
 * @param {Record<string, string>} [envelope.headers] Mail to strangers needs `List-Unsubscribe`.
 * @param {number} [envelope.timeoutMs] How long the handover is given.
 * @param {string|null} [envelope.idempotency] Names the mail, so a repeat within a day is not sent.
 * @returns {Promise<string|null>} The provider's message id, needed to match deliveries later.
 */
export async function sendNotice({ subject, text, html, replyTo }, key, envelope = {}) {
  if (!key) throw new Error('no resend key')

  const {
    from = FROM,
    to = [INBOX],
    urgent = true,
    headers = null,
    timeoutMs = TIMEOUT_MS,
    // Resend sends a key once a day; a repeat with other contents counts as sent.
    idempotency = null,
  } = envelope

  // Spread in this order so passing any header cannot drop the urgent ones.
  const sent = { ...(urgent ? URGENT_HEADERS : {}), ...(headers || {}) }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const upstream = await fetch(RESEND_ENDPOINT, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        ...(idempotency ? { 'Idempotency-Key': idempotency } : {}),
      },
      body: JSON.stringify({
        from,
        to,
        ...(replyTo ? { reply_to: replyTo } : {}),
        subject,
        text,
        ...(html ? { html } : {}),
        ...(Object.keys(sent).length ? { headers: sent } : {}),
      }),
    })

    if (!upstream.ok) {
      const said = await upstream.text().catch(() => '')
      if (idempotency && alreadySent(upstream.status, said)) return null
      const detail = said.replaceAll(key, '[redacted]').slice(0, 300)
      throw new Error(`resend returned ${upstream.status} ${detail}`.trim())
    }

    // Accepted but unreadable still means sent; treating it as a refusal would make the caller send again.
    try {
      const answer = await upstream.json()
      return typeof answer?.id === 'string' ? answer.id : null
    } catch {
      return null
    }
  } finally {
    clearTimeout(timer)
  }
}

export { INBOX, URGENT_HEADERS }
