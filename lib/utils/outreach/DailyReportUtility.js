/**
 * The daily outreach recap: per chain, letters sent today, opens and replies (machine replies left out).
 * Pure strings and functions, so a check can render it without a database or mail server.
 */

import { formatInstant, instantOf } from '../time/ZoneUtility.js'
import { escapeHtml } from '../mail/EscapeUtility.js'
import { newText, readAutoReply } from './sending/ReplyUtility.js'
import {
  HAIRLINE,
  INK,
  INK_FAINT,
  INK_SOFT,
  MONO,
  SANS,
  eyebrowMark,
  page,
  rule,
} from '../mail/FrameUtility.js'
/** The chains in the order the recap lists them. */
export const CHAINS = Object.freeze(['Draft preview', 'Introduction', 'Lawsuit', 'New business'])

/** What stands in the opens column for the chain that has no open square. */
export const NOT_TRACKED = 'not tracked'

/** What stands in the opens column for a chain that sent nothing. */
const NONE = '–'

/**
 * The chain a letter went out on. Uses the registry when given; otherwise guesses from the id,
 * because retired letters on old messages have only their id left. No variant means the draft preview.
 * @param {string|null|undefined} variantId
 * @param {((id: string) => string|null)|null} [named] Chain name for a letter id, or null if unknown.
 * @returns {string}
 */
export function chainOf(variantId, named = null) {
  if (!variantId) return 'Draft preview'
  const found = typeof named === 'function' ? named(variantId) : null
  if (found) return found
  if (String(variantId).includes('lawsuit')) return 'Lawsuit'
  return 'Introduction'
}

/** A day `days` after a `YYYY-MM-DD` date, by the calendar alone. */
export function shiftDate(date, days) {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10)
}

/** The instants a Central day runs between, start included and end not. */
export function windowOf(date) {
  return { from: instantOf(date).toISOString(), to: instantOf(shiftDate(date, 1)).toISOString() }
}

const SUFFIXES = /[\s,]+(llc|l\.l\.c\.|inc\.?|pllc|ltd\.?|corp\.?|co\.?)$/i

/** The state files names in capitals with the entity type on the end. */
export function plainName(name) {
  const bare = String(name ?? '')
    .trim()
    .replace(SUFFIXES, '')
  if (bare !== bare.toUpperCase()) return bare
  return bare.toLowerCase().replace(/\b[a-z]/g, letter => letter.toUpperCase())
}

const reasonOf = error =>
  /timeout/i.test(String(error)) ? 'a timeout' : String(error || 'an error')

/** The line a day's failed new business letters leave under that chain. */
function failedNote(failed) {
  if (!failed.length) return ''
  const reasons = new Set(failed.map(one => reasonOf(one.error)))
  const names = failed.map(one => plainName(one.name))
  if (reasons.size === 1) {
    return `${failed.length} failed on ${[...reasons][0]}: ${names.join(', ')}`
  }
  const each = failed.map((one, index) => `${names[index]} on ${reasonOf(one.error)}`)
  return `${failed.length} failed: ${each.join('; ')}`
}

/** The chain a reply is listed under when nothing ties it to one of the four. */
export const OTHER = 'Other'

/** A mailbox's auto-receipt. It passes the watch job's "Re:" filter, but no person writes it. */
const RECEIPT =
  /\b(?:we|i)(?:'ve| have)? received your (?:e-?mail|message|inquiry|enquiry|request)\b/

/**
 * Whether a reply came from a machine. Re-reads the body with today's readers too, since
 * old rows keep the verdict they were filed under.
 */
export function isAutomated(reply) {
  if (reply.intent === 'auto_reply') return true
  if (readAutoReply(reply.subject, reply.body).auto) return true
  return RECEIPT.test(String(newText(reply.body)).toLowerCase())
}

const SIGN_OFFS =
  /\b(?:get outlook for (?:ios|android)|sent from my (?:iphone|ipad|android|phone))\b.*$/i
const SAID_LIMIT = 140

/** A body filed as the raw message, headers first, which holds nothing to quote. */
const RAW_HEADERS = /^(?:delivered-to|received|return-path|x-[\w-]+|arc-[\w-]+|dkim-signature):/i

/** The first paragraph of a reply in one line; what follows it is usually a signature. */
export function saidIn(body) {
  const typed = String(newText(body)).trim()
  if (RAW_HEADERS.test(typed)) return ''
  const said = (typed.split(/\r?\n\s*\r?\n/)[0] ?? '')
    .replace(/\s+/g, ' ')
    .replace(SIGN_OFFS, '')
    .trim()
  return said.length > SAID_LIMIT ? `${said.slice(0, SAID_LIMIT - 1).trimEnd()}…` : said
}

/**
 * @param {{outreach?: object[], newBusiness?: object[], failed?: object[], replies?: object[]}} rows
 *   Sent outbound rows, sent new business rows, failed new business letters, and replies
 *   (automated ones are dropped here).
 * @param {((id: string) => string|null)|null} [named] Chain name for a letter id, used by `chainOf`.
 * @returns {{chains: object[], total: number, replies: number}}
 */
export function tallyOf(
  { outreach = [], newBusiness = [], failed = [], replies = [] },
  named = null
) {
  const counts = new Map(CHAINS.map(chain => [chain, { sent: 0, opens: 0, replies: [] }]))
  for (const row of outreach) {
    const chain = chainOf(row.variant_id, named)
    // An unlisted chain gets its own lane at the end, marked `added` so it reports its sends;
    // an `other` lane comes from replies only and has no sends.
    if (!counts.has(chain)) counts.set(chain, { sent: 0, opens: 0, replies: [], added: true })
    const one = counts.get(chain)
    one.sent += 1
    if (row.opened_at) one.opens += 1
  }
  counts.get('New business').sent = newBusiness.length

  const people = replies.filter(reply => !isAutomated(reply))
  for (const reply of people) {
    const chain = counts.has(reply.chain) ? reply.chain : OTHER
    if (!counts.has(chain)) counts.set(chain, { sent: 0, opens: 0, replies: [], other: true })
    counts.get(chain).replies.push({
      name: plainName(reply.name) || reply.from || 'Someone',
      said: saidIn(reply.body),
      optOut: reply.intent === 'opt_out',
    })
  }

  const chains = [...counts.entries()].map(([chain, { sent, opens, replies: said, other }]) => {
    const isNew = chain === 'New business'
    return {
      chain,
      sent: other ? NONE : sent,
      opens: isNew ? NOT_TRACKED : other || !sent ? NONE : String(opens),
      replies: said,
      note: isNew ? failedNote(failed) : '',
    }
  })
  return { chains, total: outreach.length + newBusiness.length, replies: people.length }
}

/**
 * Whether a tally holds nothing worth a letter. Machine replies don't count.
 * @param {ReturnType<typeof tallyOf>} tally
 */
export const isEmpty = tally =>
  tally.total === 0 && tally.replies === 0 && tally.chains.every(one => !one.note)

const onDay = (date, options) => formatInstant(instantOf(date, '12:00:00'), options)

/** The day as the recap names it: `Tuesday, Oct 27`. */
export const dayName = date =>
  `${onDay(date, { weekday: 'long' })}, ${onDay(date, { month: 'short', day: 'numeric' })}`

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`

const sentLine = tally =>
  `${plural(tally.total, 'email', 'emails')} sent today · ${plural(tally.replies, 'reply', 'replies')}`

/** What a reply line says about the person: their words, and a stop asked for. */
const replyLine = reply =>
  `${reply.name}${reply.said ? `: “${reply.said}”` : ''}${reply.optOut ? ' (asked to stop)' : ''}`

const HEAD = `font-family:${MONO};font-size:10px;font-weight:600;letter-spacing:0.14em;text-transform:uppercase;color:${INK_FAINT};padding:0 0 10px 0;border-bottom:1px solid ${HAIRLINE};`
const CELL = `font-family:${SANS};font-size:15px;line-height:1.4;color:${INK};padding:14px 0;border-bottom:1px solid ${HAIRLINE};`
const FAINT = `font-family:${SANS};font-size:13px;color:${INK_FAINT};`
const TOTAL = `font-family:${SANS};font-size:15px;font-weight:600;color:${INK};padding:14px 0 0 0;border-top:2px solid ${INK};`

/** A figure in the right-hand columns, set faint when it is not a count. */
function figure(value) {
  const text = escapeHtml(value)
  return /^\d+$/.test(String(value)) ? text : `<span style="${FAINT}">${text}</span>`
}

const LEFT = `${CELL}text-align:left;vertical-align:top;`
const RIGHT = `${CELL}text-align:right;vertical-align:top;`

/** The lines under a chain's name: a failure note, then each reply. */
function underChain(one) {
  const note = one.note
    ? `<div style="margin-top:4px;font-family:${SANS};font-size:12px;line-height:1.5;color:${INK_FAINT};">${escapeHtml(one.note)}</div>`
    : ''
  const replies = one.replies
    .map(
      reply =>
        `<div style="margin-top:8px;padding-left:10px;border-left:2px solid ${HAIRLINE};font-family:${SANS};font-size:13px;line-height:1.5;color:${INK_SOFT};"><strong style="font-weight:600;color:${INK};">${escapeHtml(reply.name)}</strong>${reply.said ? `: “${escapeHtml(reply.said)}”` : ''}${reply.optOut ? `<span style="${FAINT}font-size:12px;"> (asked to stop)</span>` : ''}</div>`
    )
    .join('')
  return note + replies
}

function tableHtml(tally) {
  const rows = tally.chains
    .map(
      one => `<tr>
          <td align="left" valign="top" style="${LEFT}">${escapeHtml(one.chain)}${underChain(one)}</td>
          <td align="right" valign="top" style="${RIGHT}">${figure(one.sent)}</td>
          <td align="right" valign="top" style="${RIGHT}">${figure(one.opens)}</td>
          <td align="right" valign="top" style="${RIGHT}">${figure(one.replies.length)}</td>
        </tr>`
    )
    .join('')

  return `<tr><td align="left" style="padding:28px 40px 0 40px;">
    <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;width:100%;">
      <tr>
        <th align="left" style="${HEAD}text-align:left;">Chain</th>
        <th align="right" width="64" style="${HEAD}width:64px;text-align:right;">Sent</th>
        <th align="right" width="104" style="${HEAD}width:104px;text-align:right;">Email opens</th>
        <th align="right" width="80" style="${HEAD}width:80px;text-align:right;">Replies</th>
      </tr>
      ${rows}
      <tr>
        <td align="left" style="${TOTAL}text-align:left;">Total</td>
        <td align="right" style="${TOTAL}text-align:right;">${escapeHtml(tally.total)}</td>
        <td align="right" style="${TOTAL}text-align:right;"></td>
        <td align="right" style="${TOTAL}text-align:right;">${escapeHtml(tally.replies)}</td>
      </tr>
    </table>
  </td></tr>`
}

function tableText(tally) {
  const rows = [
    ['Chain', 'Sent', 'Email opens', 'Replies'],
    ...tally.chains.map(one => [
      one.chain,
      String(one.sent),
      one.opens,
      String(one.replies.length),
    ]),
    ['Total', String(tally.total), '', String(tally.replies)],
  ]
  const widths = rows[0].map((_, column) => Math.max(...rows.map(row => row[column].length)))
  const line = row =>
    row
      .map((cell, column) => (column ? cell.padStart(widths[column]) : cell.padEnd(widths[column])))
      .join('   ')
      .trimEnd()
  const rule = widths.map(width => '-'.repeat(width)).join('   ')
  const body = rows.map(line)
  return [body[0], rule, ...body.slice(1, -1), rule, body.at(-1)].join('\n')
}

/**
 * The recap letter. `previews` is the preview-site line from `weeksLine` in FunnelUtility.js;
 * null or missing leaves it off.
 * @param {string} date The Central day, `YYYY-MM-DD`.
 * @param {ReturnType<typeof tallyOf>} tally
 * @param {{previews?: string|null}} [extra]
 * @returns {{subject: string, text: string, html: string}}
 */
export function renderRecap(date, tally, { previews = null } = {}) {
  const day = dayName(date)
  const subject = `Outreach recap for ${day}: ${tally.total} sent, ${plural(tally.replies, 'reply', 'replies')}`
  const notes = tally.chains.filter(one => one.note).map(one => `${one.chain}: ${one.note}`)
  const said = tally.chains.flatMap(one =>
    one.replies.map(reply => `${one.chain} reply from ${replyLine(reply)}`)
  )

  const text = [
    '// OUTREACH RECAP',
    '',
    day,
    sentLine(tally),
    ...(previews ? [previews] : []),
    '',
    tableText(tally),
    ...(notes.length ? ['', ...notes] : []),
    ...(said.length ? ['', ...said] : []),
    '',
    '--',
    'Sent daily at 5 PM Central',
    '',
  ].join('\n')

  const html = page({
    title: subject,
    preheader: `${sentLine(tally)} · ${tally.chains
      .filter(one => Number(one.sent) > 0)
      .map(one => `${one.chain} ${one.sent}`)
      .join(' · ')}`,
    content: `<tr><td align="left" style="padding:30px 40px 0 40px;">
        ${eyebrowMark('Outreach recap')}
      </td></tr>
      <tr><td align="left" style="padding:14px 40px 0 40px;">
        <h1 style="margin:0;font-family:${SANS};font-size:26px;line-height:1.2;font-weight:600;letter-spacing:-0.02em;color:${INK};">${escapeHtml(day)}</h1>
        <p style="margin:8px 0 0 0;font-family:${SANS};font-size:15px;line-height:1.5;color:${INK_SOFT};">${escapeHtml(sentLine(tally))}</p>
        ${previews ? `<p style="margin:6px 0 0 0;font-family:${SANS};font-size:14px;line-height:1.5;color:${INK_SOFT};">${escapeHtml(previews)}</p>` : ''}
      </td></tr>
      ${tableHtml(tally)}
      <tr><td align="left" style="padding:32px 40px 36px 40px;">
        ${rule()}
        <p style="margin:20px 0 0 0;font-family:${MONO};font-size:10px;letter-spacing:0.16em;text-transform:uppercase;line-height:1.9;color:${INK_FAINT};">Sent daily at 5 PM Central</p>
      </td></tr>`,
  })

  return { subject, text, html }
}
