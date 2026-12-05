/**
 * The sheet every message the studio sends is drawn on: the ground, the ink,
 * the two faces, the head a client reads before it draws anything, and the
 * slab the message opens on.
 *
 * A confirmation, an issue of the newsletter and a notice to the studio's own
 * inbox are written by three different endpoints, and each one is free to
 * decide how it looks. An inbox holding all three is where that freedom is
 * read: three palettes arrive as three senders. The values are held here so a
 * message has nothing left to decide.
 *
 * Literal hex throughout, and a stack rather than a face. A mail client
 * resolves no custom property, so a colour written as a variable is a black
 * rule on a black ground; and it fetches no stylesheet, so a face that has to
 * be downloaded is a face nobody is shown. What is written out is the site's
 * own paper palette, because paper is the ground the studio is on.
 */

import { ANNOTATION, WORDMARK } from './identity.js'

/** Content column width, in pixels. 600 clears every client's clipping point. */
export const WIDTH = 600

export const PAGE = '#f6f6f5'
export const CARD = '#ffffff'
export const INK = '#0a0a0a'
export const INK_SOFT = '#474747'
export const INK_FAINT = '#767676'
export const ACCENT = '#1a4ed8'
export const HAIRLINE = '#e3e3e1'
export const SLAB = '#000000'
export const SLAB_INK_MUTE = '#9a9a9a'

/**
 * The studio's faces, each named ahead of the stack a client already holds.
 *
 * Neither can be delivered with a message, so the fallback is what most
 * readers are shown; it is named in the order that keeps the setting at the
 * same width on every platform.
 */
export const SANS =
  "Geist, -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif"
export const MONO = "'Geist Mono', Consolas, 'Courier New', Courier, monospace"

const HTML_ENTITIES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

/** Escape text for an element body or a double-quoted attribute. */
export function escapeHtml(value) {
  if (value === null || value === undefined) return ''
  return String(value).replace(/[&<>"']/g, character => HTML_ENTITIES[character])
}

/**
 * The head, which is metadata and a title and nothing else.
 *
 * The two colour-scheme lines are what stops a client that inverts a message
 * for a dark reader from inverting this one. The palette is a light one drawn
 * on cells with their own ground, and a client that flips the type without
 * flipping the cell leaves white ink on white paper.
 */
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

/**
 * The line a client shows beside the subject before the message is opened.
 *
 * The invisible characters trailing it fill the rest of the preview, which
 * otherwise runs on into whatever the frame says first — the studio's own
 * address.
 */
function preheaderBand(text) {
  if (!text) return ''
  const padding = '&#847;&zwnj;&nbsp;'.repeat(60)
  return `<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:${PAGE};">${escapeHtml(text)}${padding}</div>`
}

/**
 * The black slab the message opens on.
 *
 * Most readers see a blocked image where the mark is, which is why the
 * studio's name is set in the lines beside it as well as in the picture.
 */
function masthead() {
  const annotation = ANNOTATION.map(
    line =>
      `<div style="font-family:${MONO};font-size:10px;letter-spacing:0.16em;text-transform:uppercase;line-height:1.7;color:${SLAB_INK_MUTE};">${escapeHtml(line)}</div>`
  ).join('')

  return `<tr><td bgcolor="${SLAB}" style="padding:26px 40px;background-color:${SLAB};">
    <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;width:100%;">
      <tr>
        <td align="left" valign="middle" style="line-height:0;font-size:0;"><img src="${escapeHtml(WORDMARK.src)}" alt="TaylorURL" width="${WORDMARK.width}" height="${WORDMARK.height}" style="display:block;width:${WORDMARK.width}px;height:${WORDMARK.height}px;border:0;outline:none;text-decoration:none;" /></td>
        <td align="right" valign="middle">${annotation}</td>
      </tr>
    </table>
  </td></tr>`
}

/**
 * The two-sided section head the studio's mail opens a passage with: a short
 * accent rule, then the label in the mono face.
 *
 * The caller supplies the row it sits in, because a letter hangs a second
 * thing off the right of that row and a notice does not.
 *
 * @param {string} label What is speaking.
 * @returns {string} One table, with no row around it.
 */
export function eyebrowMark(label) {
  return `<table role="presentation" border="0" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
      <tr>
        <td width="32" valign="middle" style="width:32px;line-height:0;font-size:0;"><table role="presentation" border="0" cellpadding="0" cellspacing="0" width="32" style="border-collapse:collapse;width:32px;"><tr><td height="1" style="height:1px;line-height:1px;font-size:0;background-color:${ACCENT};">&nbsp;</td></tr></table></td>
        <td width="12" style="width:12px;font-size:1px;line-height:1px;">&nbsp;</td>
        <td valign="middle" style="font-family:${MONO};font-size:11px;font-weight:600;letter-spacing:0.16em;text-transform:uppercase;color:${ACCENT};">// ${escapeHtml(label)}</td>
      </tr>
    </table>`
}

/**
 * A hairline across the content column, as a table rather than a border,
 * because Outlook draws a border on a cell at whatever width it likes.
 */
export function rule(margin = '0') {
  return `<table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;width:100%;margin:${margin};">
      <tr><td height="1" style="height:1px;line-height:1px;font-size:0;background-color:${HAIRLINE};">&nbsp;</td></tr>
    </table>`
}

/**
 * One whole message: the document, the ground, the centred card and the slab
 * at the top of it. The caller supplies the rows that go under the slab.
 *
 * Nested tables and inline styles all the way down, because Outlook on Windows
 * lays a message out with Word's engine, which understands table cells and
 * little else.
 *
 * @param {object} options
 * @param {string} options.title The document title.
 * @param {string} [options.preheader] The line shown beside the subject.
 * @param {string} options.content Table rows, drawn inside the card.
 * @returns {string} A complete HTML document.
 */
export function page({ title, preheader = '', content }) {
  return `<!doctype html>
<html lang="en" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
${documentHead(title)}
<body style="margin:0;padding:0;width:100%;background-color:${PAGE};">
${preheaderBand(preheader)}
<table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;background-color:${PAGE};">
  <tr><td align="center" style="padding:24px 12px;">
    <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="${WIDTH}" style="width:${WIDTH}px;max-width:100%;border-collapse:collapse;background-color:${CARD};border:1px solid ${HAIRLINE};">
      ${masthead()}
      ${content}
    </table>
  </td></tr>
</table>
</body>
</html>`
}
