// The site reads this through `@lib` too, so a wording change moves the pages and the mail together.

import { IS_SECOND_SITE } from '../../constants/site/CurrentSiteConstants.js'
import { escapeHtml as esc } from './EscapeUtility.js'

export const BIO_NAME = 'Trenton Taylor'

// Also the title the structured data claims. A one-person studio, so not "CEO".
export const BIO_TITLE = 'Owner'

// JPEG, not the site's WebP, which Outlook on Windows does not draw. 160px source drawn at 80 for retina.
export const BIO_PORTRAIT = 'https://www.taylorurl.com/images/trenton-taylor-email.jpg'

const PORTRAIT_SIZE = 80

// Directory listings are matched against this exact format.
export const BIO_PHONE = '(936) 391-1956'

export const BIO_PHONE_HREF = 'tel:+19363911956'

// Only the last sentence differs between the two sites. Mail is always sent from the
// studio's deployment, so every message uses the studio's wording.
const STUDIO_BIO_TEXT =
  'I was a district manager. We needed software, so I built it. I left that job to do this ' +
  'full time. I now build and look after websites for business owners across Southeast ' +
  'Texas.'

const SECOND_SITE_BIO_TEXT =
  'I was a district manager. We needed software, so I built it. I left that job to do this ' +
  'full time. I now build software to order, repair conversion tracking, and run outbound ' +
  'email for companies that need one of the three.'

export const BIO_TEXT = IS_SECOND_SITE ? SECOND_SITE_BIO_TEXT : STUDIO_BIO_TEXT

/**
 * The bio as inline HTML with no wrapper; the caller supplies the row and padding.
 * @returns {string} The bio, escaped.
 */
export function bioHtml() {
  return esc(BIO_TEXT)
}

/**
 * Portrait, name and bio as one table. The border sits on the image, not a padded
 * cell, so no gap shows between frame and photo. Colours come from the caller's band.
 * @param {object} options
 * @param {string} options.sans Font stack the name and prose are set in.
 * @param {string} options.ink Colour of the name.
 * @param {string} options.body Colour of the prose.
 * @param {string} options.hairline Colour of the frame.
 * @param {string} [options.subtitle] A line between the name and the prose.
 * @param {string} [options.subtitleStyle] Declarations for that line.
 * @returns {string} One table's worth of markup, with no band around it.
 */
export function bioBlock({ sans, ink, body, hairline, subtitle = '', subtitleStyle = '' }) {
  const portrait =
    `<img src="${BIO_PORTRAIT}" width="${PORTRAIT_SIZE}" height="${PORTRAIT_SIZE}" ` +
    `alt="${esc(BIO_NAME)}" style="display:block;width:${PORTRAIT_SIZE}px;` +
    `height:${PORTRAIT_SIZE}px;border:1px solid ${hairline};border-radius:6px;" />`

  const name =
    `<p style="margin:0;font-family:${sans};font-size:15px;line-height:1.4;` +
    `font-weight:600;color:${ink};">${esc(BIO_NAME)}</p>`

  const second = subtitle ? `<p style="margin:6px 0 0 0;${subtitleStyle}">${esc(subtitle)}</p>` : ''

  const prose =
    `<p style="margin:10px 0 0 0;font-family:${sans};font-size:13px;line-height:1.65;` +
    `color:${body};">${bioHtml()}</p>`

  return (
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" ' +
    'style="border-collapse:collapse;width:100%;"><tr>' +
    `<td width="${PORTRAIT_SIZE}" valign="top" style="width:${PORTRAIT_SIZE}px;` +
    `line-height:0;font-size:0;">${portrait}</td>` +
    '<td width="18" style="width:18px;font-size:1px;line-height:1px;">&nbsp;</td>' +
    `<td valign="top">${name}${second}${prose}</td>` +
    '</tr></table>'
  )
}

/**
 * The bio for a message's plain-text part.
 * @returns {string} The bio as one paragraph of text.
 */
export function bioText() {
  return BIO_TEXT
}
