// Literal hex and system font stacks only: mail clients resolve no CSS variables
// and fetch no stylesheets or web fonts.

import { escapeHtml } from './EscapeUtility.js'
import { ANNOTATION, WORDMARK } from '../../constants/mail/IdentityConstants.js'

// 600px clears every client's clipping point.
export const WIDTH = 600

export const PAGE = '#f0eee6'
const CARD = '#faf9f5'

export const INK = '#141413'

// Contrast: #44423d is 9.53:1 on the card, #72716b is 4.65:1.
export const INK_SOFT = '#44423d'
export const INK_FAINT = '#72716b'

export const ACCENT = '#1a4ed8'

export const HAIRLINE = '#e0ddd3'

// #b0aea5 is 7.48:1 on the slab, which the smallest type needs.
const SLAB = '#1f1e1d'
const SLAB_INK = '#f0eee6'
const SLAB_INK_MUTE = '#b0aea5'

// Web fonts cannot ship with a message; fallbacks are ordered to keep the same width on every platform.
export const SANS =
  "Geist, -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif"
export const MONO = "'Geist Mono', Consolas, 'Courier New', Courier, monospace"

// The color-scheme lines stop dark-mode clients inverting the text but not the cells.
function documentHead(title) {
  return `<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="x-apple-disable-message-reformatting" />
<meta name="color-scheme" content="light" />
<meta name="supported-color-schemes" content="light" />
<title>${escapeHtml(title)}</title>
</head>`
}

// Invisible padding fills the preview so it does not run into the studio's address.
function preheaderBand(text) {
  if (!text) return ''
  const padding = '&#847;&zwnj;&nbsp;'.repeat(60)
  return `<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:${PAGE};">${escapeHtml(text)}${padding}</div>`
}

// Messages sent for a client carry the client's whole brand. `wordmark` means the image
// already spells the name, so it is not set again beside it.
export const STUDIO_BRAND = {
  name: 'TaylorURL',
  markUrl: WORDMARK.src,
  markWidth: WORDMARK.width,
  markHeight: WORDMARK.height,
  wordmark: true,
  annotation: ANNOTATION,
  ground: 'dark',
  accent: ACCENT,
}

// Most readers block images, so the name is set as text unless the mark is a wordmark.
function lockup(brand, light) {
  const mark = brand.markUrl
    ? `<img src="${escapeHtml(brand.markUrl)}" alt="${escapeHtml(brand.name)}" width="${brand.markWidth}" height="${brand.markHeight}" style="display:block;width:${brand.markWidth}px;height:${brand.markHeight}px;border:0;outline:none;text-decoration:none;" />`
    : ''

  if (brand.wordmark && mark) {
    return `<td align="left" valign="middle" style="line-height:0;font-size:0;">${mark}</td>`
  }

  const named = `<td valign="middle" style="font-family:${MONO};font-size:15px;font-weight:600;letter-spacing:0.04em;text-transform:uppercase;line-height:1.3;color:${light ? INK : SLAB_INK};">${escapeHtml(brand.name)}</td>`
  if (!mark) {
    return `<td align="left" valign="middle" style="font-family:${MONO};font-size:15px;font-weight:600;letter-spacing:0.04em;text-transform:uppercase;line-height:1.3;color:${light ? INK : SLAB_INK};">${escapeHtml(brand.name)}</td>`
  }

  return `<td align="left" valign="middle"><table role="presentation" border="0" cellpadding="0" cellspacing="0" style="border-collapse:collapse;"><tr><td valign="middle" style="line-height:0;font-size:0;">${mark}</td><td width="14" style="width:14px;font-size:1px;line-height:1px;">&nbsp;</td>${named}</tr></table></td>`
}

// Dark client logos vanish on the charcoal slab, so a brand that needs a pale ground
// opens on the card with a hairline instead.
/** @param {object} [brand] Who the message is from. Defaults to the studio. */
function masthead(brand = STUDIO_BRAND) {
  const light = brand.ground === 'light'
  const ink = light ? INK_FAINT : SLAB_INK_MUTE
  const annotation = (brand.annotation || [])
    .map(
      line =>
        `<div style="font-family:${MONO};font-size:10px;letter-spacing:0.16em;text-transform:uppercase;line-height:1.7;color:${ink};">${escapeHtml(line)}</div>`
    )
    .join('')

  const row = `<tr>
        ${lockup(brand, light)}
        <td align="right" valign="middle">${annotation}</td>
      </tr>`

  if (light) {
    return `<tr><td bgcolor="${CARD}" style="padding:28px 40px 0 40px;background-color:${CARD};">
    <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;width:100%;">
      ${row}
    </table>
    ${rule('24px 0 0 0')}
  </td></tr>`
  }

  return `<tr><td bgcolor="${SLAB}" style="padding:26px 40px;background-color:${SLAB};">
    <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;width:100%;">
      ${row}
    </table>
  </td></tr>`
}

/**
 * Section head: a short accent rule, then the label in mono. The caller supplies the row.
 * @param {string} label
 * @param {string} [accent]
 * @returns {string} One table, with no row around it.
 */
export function eyebrowMark(label, accent = ACCENT) {
  return `<table role="presentation" border="0" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
      <tr>
        <td width="32" valign="middle" style="width:32px;line-height:0;font-size:0;"><table role="presentation" border="0" cellpadding="0" cellspacing="0" width="32" style="border-collapse:collapse;width:32px;"><tr><td height="1" style="height:1px;line-height:1px;font-size:0;background-color:${accent};">&nbsp;</td></tr></table></td>
        <td width="12" style="width:12px;font-size:1px;line-height:1px;">&nbsp;</td>
        <td valign="middle" style="font-family:${MONO};font-size:11px;font-weight:600;letter-spacing:0.16em;text-transform:uppercase;color:${accent};">// ${escapeHtml(label)}</td>
      </tr>
    </table>`
}

// A table, not a border: Outlook draws cell borders at any width it likes.
export function rule(margin = '0') {
  return `<table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;width:100%;margin:${margin};">
      <tr><td height="1" style="height:1px;line-height:1px;font-size:0;background-color:${HAIRLINE};">&nbsp;</td></tr>
    </table>`
}

/**
 * One whole message around the caller's rows. Nested tables and inline styles,
 * because Outlook on Windows lays mail out with Word's engine.
 * @param {object} options
 * @param {string} options.title The document title.
 * @param {string} [options.preheader] The line shown beside the subject.
 * @param {string} options.content Table rows, drawn inside the card.
 * @param {object} [options.brand] Who the message is from. Defaults to the studio.
 * @returns {string} A complete HTML document.
 */
export function page({ title, preheader = '', content, brand = STUDIO_BRAND }) {
  return `<!doctype html>
<html lang="en" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
${documentHead(title)}
<body style="margin:0;padding:0;width:100%;background-color:${PAGE};">
${preheaderBand(preheader)}
<table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;background-color:${PAGE};">
  <tr><td align="center" style="padding:24px 12px;">
    <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="${WIDTH}" style="width:${WIDTH}px;max-width:100%;border-collapse:collapse;background-color:${CARD};border:1px solid ${HAIRLINE};">
      ${masthead(brand)}
      ${content}
    </table>
  </td></tr>
</table>
</body>
</html>`
}
