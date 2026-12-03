// Outlook on Windows uses Word's engine, so layout is nested tables with inline styles
// and padding. Gmail strips SVG, so artwork is PNG. Pure, for the serverless sender.

import { audienceOf } from './AudienceUtility.js'
import { escapeHtml } from './EscapeUtility.js'
import { BIO_NAME, BIO_PHONE, BIO_PHONE_HREF, bioBlock, bioText } from './BioUtility.js'
import {
  ACCENT,
  HAIRLINE,
  INK,
  INK_FAINT,
  INK_SOFT,
  MONO,
  SANS,
  WIDTH,
  eyebrowMark,
  page,
  rule,
} from './FrameUtility.js'
import { blocksFor } from './IssueUtility.js'
import { ANNOTATION } from '../../constants/mail/IdentityConstants.js'

// Only http, https and mailto survive; a `javascript:` or `data:` link renders as plain text.
function safeUrl(value) {
  const raw = typeof value === 'string' ? value.trim() : ''
  if (!raw) return null
  if (/^(https?:|mailto:)/i.test(raw)) return raw
  return null
}

/**
 * Adds UTM tags to the studio's own links only; client links and already-tagged links are left alone.
 * @param {string} value The link as authored.
 * @param {string} campaign The issue's slug.
 * @param {string} siteUrl The studio's origin.
 * @returns {string} The link, tagged or untouched.
 */
export function campaignUrl(value, campaign, siteUrl) {
  const raw = safeUrl(value)
  if (!raw || !campaign || !/^https?:/i.test(raw)) return value
  let url
  let site
  try {
    url = new URL(raw)
    site = new URL(siteUrl)
  } catch {
    return value
  }
  if (url.host !== site.host) return value
  if (url.searchParams.has('utm_source')) return value
  url.searchParams.set('utm_source', 'newsletter')
  url.searchParams.set('utm_medium', 'email')
  url.searchParams.set('utm_campaign', campaign)
  return url.toString()
}

// Tagged once over the body so the HTML and text parts carry the same links.
function tagged(body, campaign, siteUrl) {
  if (!campaign || !Array.isArray(body)) return body
  return body.map(block =>
    block?.type === 'button' && block.href
      ? { ...block, href: campaignUrl(block.href, campaign, siteUrl) }
      : block
  )
}

/**
 * The one-click unsubscribe link, used in the footer and the `List-Unsubscribe` header.
 * @param {string} endpoint - Absolute URL of the unsubscribe function.
 * @param {string} token - The subscriber's `unsub_token`.
 */
export function unsubscribeUrl(endpoint, token) {
  const base = safeUrl(endpoint)
  if (!base || !token) return null
  const separator = base.includes('?') ? '&' : '?'
  return `${base}${separator}token=${encodeURIComponent(token)}`
}

function signOff(senderName) {
  return typeof senderName === 'string' ? senderName.trim() : ''
}

function row(inner, padding = '0 40px') {
  return `<tr><td align="left" style="padding:${padding};font-family:${SANS};">${inner}</td></tr>`
}

function heading(block) {
  const level = block.level === 3 ? 3 : 2
  const size = level === 3 ? 18 : 23
  return row(
    `<h${level} style="margin:0;padding:36px 0 0 0;font-family:${SANS};font-size:${size}px;line-height:1.25;font-weight:600;letter-spacing:-0.02em;color:${INK};">${escapeHtml(block.text)}</h${level}>`
  )
}

function paragraph(block) {
  return row(
    `<p style="margin:0;padding:14px 0 0 0;font-family:${SANS};font-size:16px;line-height:1.65;color:${INK_SOFT};">${escapeHtml(block.text)}</p>`
  )
}

// Outlook ignores `max-width`, so width and height must be attributes too.
function image(block) {
  const src = safeUrl(block.src)
  if (!src) return ''
  const width = Math.min(Number(block.width) || WIDTH - 80, WIDTH - 80)
  const ratio = Number(block.width) > 0 && Number(block.height) > 0 ? block.height / block.width : 0
  const height = Math.round(Number(block.height) > 0 ? width * ratio : width * 0.5625)
  return row(
    `<img src="${escapeHtml(src)}" alt="${escapeHtml(block.alt || '')}" width="${width}" height="${height}" style="display:block;width:${width}px;height:${height}px;border:0;outline:none;text-decoration:none;" />`,
    '24px 40px 0 40px'
  )
}

// A table, because Outlook does not make an anchor's padding clickable.
function button(block) {
  const href = safeUrl(block.href)
  const label = escapeHtml(block.text || '')
  if (!href || !label) return ''
  return row(
    `<table role="presentation" border="0" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
      <tr><td align="center" bgcolor="${ACCENT}" style="border-radius:4px;">
        <a href="${escapeHtml(href)}" style="display:inline-block;padding:14px 26px;font-family:${SANS};font-size:15px;font-weight:500;letter-spacing:-0.01em;color:#ffffff;text-decoration:none;">${label}</a>
      </td></tr>
    </table>`,
    '28px 40px 4px 40px'
  )
}

function divider() {
  return row(rule(), '32px 40px 4px 40px')
}

function list(block) {
  const items = Array.isArray(block.items) ? block.items : []
  if (items.length === 0) return ''
  const tag = block.ordered ? 'ol' : 'ul'
  const entries = items
    .map(
      item =>
        `<li style="margin:0 0 10px 0;font-family:${SANS};font-size:16px;line-height:1.6;color:${INK_SOFT};">${escapeHtml(item)}</li>`
    )
    .join('')
  return row(`<${tag} style="margin:0;padding:16px 0 0 22px;">${entries}</${tag}>`)
}

const BLOCKS = { heading, paragraph, image, button, divider, list }

function renderBlocks(body, audience) {
  return blocksFor(body, audience)
    .map(block => {
      const render = block && BLOCKS[block.type]
      return render ? render(block) : ''
    })
    .join('')
}

/**
 * @param {object} params
 * @param {{title: string, preheader?: string, body?: Array}} params.issue
 * @param {string} params.unsubscribe - The subscriber's unsubscribe URL.
 * @param {string} [params.viewUrl] - The web version of this issue.
 * @param {string} [params.senderName]
 * @param {string|null} [params.audience] - The reader's side of the list. Null draws every block.
 * @returns {string} A complete HTML document.
 */
export function renderIssueHtml({
  issue,
  unsubscribe,
  viewUrl,
  senderName = 'TaylorURL LLC',
  audience = null,
}) {
  const sender = signOff(senderName)
  const unsubHref = safeUrl(unsubscribe)
  const webHref = safeUrl(viewUrl)
  const title = escapeHtml(issue.title || '')

  const eyebrow = `<tr><td align="left" style="padding:30px 40px 0 40px;">
    <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;width:100%;">
      <tr>
        <td align="left" valign="middle">
          ${eyebrowMark('Notes')}
        </td>
        ${
          webHref
            ? `<td align="right" valign="middle" style="font-family:${MONO};font-size:10px;letter-spacing:0.14em;text-transform:uppercase;"><a href="${escapeHtml(webHref)}" style="color:${INK_FAINT};text-decoration:none;">Read on the web</a></td>`
            : '<td></td>'
        }
      </tr>
    </table>
  </td></tr>`

  const standfirst = issue.preheader
    ? `<tr><td align="left" style="padding:12px 40px 0 40px;">
    <p style="margin:0;font-family:${SANS};font-size:17px;line-height:1.5;color:${INK_FAINT};">${escapeHtml(issue.preheader)}</p>
  </td></tr>`
    : ''

  const headline = `<tr><td align="left" style="padding:14px 40px 0 40px;">
    <h1 style="margin:0;font-family:${SANS};font-size:30px;line-height:1.15;font-weight:600;letter-spacing:-0.03em;color:${INK};">${title}</h1>
  </td></tr>`

  const footer = `<tr><td align="left" style="padding:36px 40px 40px 40px;border-top:1px solid ${HAIRLINE};font-family:${SANS};font-size:13px;line-height:1.6;color:${INK_FAINT};">
    ${bioBlock({
      sans: SANS,
      ink: INK,
      body: INK_SOFT,
      hairline: HAIRLINE,
    })}
    ${rule('26px 0 0 0')}
    <p style="margin:20px 0 0 0;font-family:${MONO};font-size:10px;letter-spacing:0.16em;text-transform:uppercase;line-height:1.9;color:${INK_FAINT};">${escapeHtml(sender)}<br />${escapeHtml(ANNOTATION[1])}<br /><a href="${BIO_PHONE_HREF}" style="color:${INK_FAINT};text-decoration:none;">${escapeHtml(BIO_PHONE)}</a></p>
    ${
      unsubHref
        ? `<p style="margin:10px 0 0 0;"><a href="${escapeHtml(unsubHref)}" style="color:${ACCENT};text-decoration:underline;">Unsubscribe</a></p>`
        : ''
    }
  </td></tr>`

  return page({
    title: issue.title || '',
    preheader: issue.preheader,
    content: `${eyebrow}
      ${headline}
      ${standfirst}
      ${renderBlocks(issue.body, audience)}
      <tr><td style="height:8px;line-height:8px;font-size:0;">&nbsp;</td></tr>
      ${footer}`,
  })
}

function textBlock(block) {
  switch (block.type) {
    case 'heading':
      return `\n${String(block.text || '').toUpperCase()}\n`
    case 'paragraph':
      return String(block.text || '')
    case 'image': {
      const src = safeUrl(block.src)
      const alt = block.alt || 'Image'
      return src ? `[${alt}: ${src}]` : `[${alt}]`
    }
    case 'button': {
      const href = safeUrl(block.href)
      return href ? `${block.text || 'Open'}: ${href}` : ''
    }
    case 'divider':
      return '--------------------------------------------------'
    case 'list': {
      const items = Array.isArray(block.items) ? block.items : []
      return items.map(item => `  - ${item}`).join('\n')
    }
    default:
      return ''
  }
}

/**
 * The plain-text part, with the same unsubscribe link as the HTML part.
 * @param {object} params - Same shape as {@link renderIssueHtml}.
 * @returns {string}
 */
export function renderIssueText({
  issue,
  unsubscribe,
  viewUrl,
  senderName = 'TaylorURL LLC',
  audience = null,
}) {
  const sender = signOff(senderName)
  const unsubHref = safeUrl(unsubscribe)
  const webHref = safeUrl(viewUrl)
  const blocks = blocksFor(issue.body, audience)

  const parts = [issue.title || '', '']
  if (issue.preheader) parts.push(issue.preheader, '')
  for (const block of blocks) {
    const rendered = block ? textBlock(block) : ''
    if (rendered) parts.push(rendered, '')
  }
  if (webHref) parts.push(`Read this on the web: ${webHref}`, '')
  parts.push('--', BIO_NAME, bioText(), '')
  if (sender) parts.push(sender)
  parts.push(BIO_PHONE)
  if (unsubHref) {
    parts.push(`Unsubscribe: ${unsubHref}`)
  }
  return parts
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/**
 * Both parts of one subscriber's copy plus the RFC 8058 unsubscribe link. The side
 * comes from the subscriber's row unless `audience` overrides it.
 * @param {object} params
 * @param {object} params.issue - The `newsletter_issues` row.
 * @param {{unsub_token: string, source?: string}} params.subscriber - The `subscribers` row.
 * @param {string} params.unsubscribeEndpoint - Absolute URL of the unsubscribe function.
 * @param {string} [params.siteUrl] - Origin the web version is served from.
 * @param {string} [params.audience] - The side to draw, in place of the subscriber's own.
 * @returns {{subject: string, html: string, text: string, unsubscribeUrl: string|null, audience: string}}
 */
export function renderIssueEmail({
  issue,
  subscriber,
  unsubscribeEndpoint,
  siteUrl = 'https://www.taylorurl.com',
  audience = audienceOf(subscriber),
}) {
  const unsubscribe = unsubscribeUrl(unsubscribeEndpoint, subscriber?.unsub_token)
  const campaign = issue.slug || null
  const viewUrl = campaign ? campaignUrl(`${siteUrl}/notes/${campaign}`, campaign, siteUrl) : null
  const carried = { ...issue, body: tagged(issue.body, campaign, siteUrl) }
  return {
    subject: issue.title || '',
    html: renderIssueHtml({ issue: carried, unsubscribe, viewUrl, audience }),
    text: renderIssueText({ issue: carried, unsubscribe, viewUrl, audience }),
    unsubscribeUrl: unsubscribe,
    audience,
  }
}
