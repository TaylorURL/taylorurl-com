/**
 * Lays out an outreach message as both HTML and plain text from one content object, so the two
 * halves can't drift apart. Tables and inline styles only: Outlook renders with the Word engine
 * (no flexbox, grid or head stylesheet). Colors are the site's tokens flattened to hex, since mail
 * clients resolve no CSS variables or alpha. Every fact is text, because images are often off.
 */

import {
  PORTFOLIO_PROJECTS,
  portfolioEmailPreviewSrc,
} from '../../../src/constants/portfolio/PortfolioConstants.js'
import { CLIENT_REVIEWS as REVIEWS } from '../../../src/constants/reputation/ReviewConstants.js'
import { BIO_NAME, BIO_PHONE, BIO_TITLE, bioBlock, bioText } from '../mail/BioUtility.js'
import { escapeHtml as esc } from '../mail/EscapeUtility.js'
import { ANNOTATION, TRADING_LINE, WORDMARK } from '../../constants/mail/IdentityConstants.js'
import { clockIn } from '../time/ZoneUtility.js'

/** Host for every link a reader can follow. It matches the sending domain, since filters flag mismatched links. */
export const OUTREACH_ORIGIN =
  process.env.OUTREACH_SITE_URL || 'https://www.baytownwebdevelopment.com'

/** Host for images. No reader sees these URLs, so they stay on the host that publishes the files. */
const SITE = 'https://www.taylorurl.com'

const START_URL = `${OUTREACH_ORIGIN}/start`

/**
 * UTM tags for clicks out of a cold message. Plain links, no redirect: filters treat a redirect as
 * a link shortener. `utm_content` carries the message token to tie a click to one business.
 */
const CAMPAIGN = { source: 'outreach', medium: 'email', name: 'cold' }

/** A page on the studio's site, tagged so a click can be traced back to the message. */
function taggedUrl(path, track, origin = OUTREACH_ORIGIN) {
  const href = `${origin}${path}`
  if (!track) return href
  const tags = new URLSearchParams({
    utm_source: CAMPAIGN.source,
    utm_medium: CAMPAIGN.medium,
    utm_campaign: CAMPAIGN.name,
    utm_content: track,
  })
  return `${href}?${tags}`
}

function startUrl(track, origin = OUTREACH_ORIGIN) {
  return taggedUrl('/start', track, origin)
}

/**
 * The portfolio link for laid-out letters. The cold letter leaves it out on purpose: it
 * introduces rather than sells.
 * @param {string|null} track The message's own token.
 * @param {string} [origin] The host of the address the letter leaves from.
 */
export function workUrl(track, origin = OUTREACH_ORIGIN) {
  return taggedUrl('/portfolio', track, origin)
}

/**
 * The one link in a cold letter, under the sign-off: the studio home page, so the reader can see
 * who is asking them to call.
 * @param {string|null} track The message's own token.
 */
export function homeUrl(track) {
  return taggedUrl('/', track, SITE)
}

/** The image URL an open is read from. Captures and the fallback pixel use the same address. */
function trackedImage(track, origin = OUTREACH_ORIGIN) {
  return `${origin}/api/outreach/open?t=${encodeURIComponent(track)}`
}

/** The square a message with no capture carries instead: one pixel, with no alt text. */
const openSquare = (track, origin) =>
  `<img src="${esc(trackedImage(track, origin))}" alt="" width="1" height="1" ` +
  'style="display:block;width:1px;height:1px;border:0;">'

// The name comes from the bio so it can't drift from it; a plain letter's sign-off is the only
// place that says who wrote it.
const SIGNATURE = { name: BIO_NAME, studio: 'TaylorURL' }

/** The studio's one inbox: where the enquiry form and reply reader deliver, and where proofs go. */
export const STUDIO_INBOX = 'trenton@taylorurl.com'

const CONTACT_EMAILS = [STUDIO_INBOX]

// Shown with the other contact routes: a sender nobody recognizes needs to show a person will answer.
const REPLY_REACHES = 'Reply to this message and it comes straight to me.'

/** Client sites shown as proof in one message. */
const WORK_SHOWN = 3

// 600px is the width Outlook's reading pane and desktop clients agree on. The preview width
// follows from the padding and hairline; height follows from the 1200x750 captures.
const SHEET_WIDTH = 600
const SHEET_PAD = 28
const PREVIEW_WIDTH = SHEET_WIDTH - SHEET_PAD * 2 - 2
const PREVIEW_HEIGHT = Math.round((PREVIEW_WIDTH * 750) / 1200)

// Trustpilot's own brand asset, unaltered (brand rules forbid recoloring). Files are 2x for retina;
// the black mark is for light grounds, the white for clients that draw the strip dark.
const TRUSTPILOT = {
  src: `${SITE}/images/email/trustpilot-on-light.png`,
  darkSrc: `${SITE}/images/email/trustpilot-on-dark.png`,
  width: 130,
  height: 32,
}

// The head's style block and the marks in the sheet must use the same class names.
const INK_LIGHT = 'ink-light'
const INK_DARK = 'ink-dark'

/**
 * Said once for the set, as text: star characters get caught by emoji filters. Every quote is
 * five stars.
 */
const REVIEW_RATING = '5 Out Of 5'

const SANS = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif"
const MONO = "SFMono-Regular, Consolas, 'Liberation Mono', Menlo, monospace"

const FIGURE_SIZE = 56
const FIGURE_SIZE_LONG = 40
// A third of the figure and a step above body text, so it reads as numbers without competing.
const SUPPORT_SIZE = 20
const HEAD_SIZE = 22
const LEAD_SIZE = 16
const BODY_SIZE = 15
const BODY_SM_SIZE = 14
const META_SIZE = 13
const FINE_SIZE = 12
const LABEL_SIZE = 11
const LABEL_SM_SIZE = 10

/** Matches --track-caps. */
const TRACK_CAPS = '0.22em'

// From :root in src/styles/index.css, flattened because mail clients resolve no CSS variables.
const PAGE = '#f0eee6'
const SHEET = '#faf9f5'
const INK = '#141413'

// Not flattened from the site's alphas (that would land too light); cut to hold the old
// neutrals' contrast, about 8.4, 5.8 and 4.8 to 1 on the sheet.
const INK_SOFT = '#4c4a45'
const INK_MUTE = '#64625d'
const INK_FAINT = '#706e68'

const HAIRLINE = '#e0ddd3'
const HAIRLINE_STRONG = '#cfcbbf'
const ACCENT = '#1a4ed8'
const ACCENT_FILL = '#2b64f0'
const ON_ACCENT = '#ffffff'

// The `data-ground="dark"` palette. Accent and muted ink are lightened to keep contrast on
// the warm charcoal ground (5.27:1 and 6.67:1).
const SLAB = '#1f1e1d'
const SLAB_INK = '#f0eee6'
const SLAB_INK_MUTE = '#a6a49c'
const SLAB_ACCENT = '#5c8cff'

/** Ink, wash and edge per score band. `plain` is for a message with no reading, so it reads as fact, not a verdict. */
const BANDS = {
  poor: { ink: '#cf1f1f', wash: '#fef2f2', edge: '#fca5a5' },
  fair: { ink: '#b45309', wash: '#fef5e7', edge: '#fbd89d' },
  good: { ink: '#0f7a56', wash: '#e7f8f2', edge: '#9fe3cd' },
  plain: { ink: INK, wash: PAGE, edge: HAIRLINE_STRONG },
}

/** A phone number as a dialable href, which is digits and a leading plus. */
const dial = phone => `tel:${String(phone).replace(/[^\d+]/g, '')}`

/** Inline type declarations, since mail clients ignore stylesheets. */
function type({ size, weight = 400, height = 1.6, color = INK, face = SANS, track, caps }) {
  return [
    `font-family:${face}`,
    `font-size:${size}px`,
    `font-weight:${weight}`,
    `line-height:${height}`,
    `color:${color}`,
    track ? `letter-spacing:${track}` : '',
    caps ? 'text-transform:uppercase' : '',
  ]
    .filter(Boolean)
    .join(';')
}

const label = (color, size = LABEL_SIZE) =>
  type({ size, weight: 600, height: 1.4, color, face: MONO, track: TRACK_CAPS, caps: true })

/**
 * An image that still looks intentional with images off: fixed size so it doesn't collapse,
 * a ground behind it, and alt text styled to fit the band. A cutout gets no ground, or the
 * ground shows as a box on tinted or dark-mode panes.
 *
 * @param {object} spec The image and the band it sits on.
 * @param {string} spec.src Absolute URL; a mail client resolves nothing relative.
 * @param {string} spec.alt What the picture shows, which is what a reader gets instead.
 * @param {number} spec.width Drawn width in pixels.
 * @param {number} spec.height Drawn height in pixels.
 * @param {string} spec.ground The colour behind it, painted unless it is a cutout.
 * @param {string} spec.ink The colour its alt text is set in.
 * @param {boolean} [spec.fluid] Whether it may shrink below its width on a phone.
 * @param {boolean} [spec.cutout] Whether the file carries its own transparency.
 * @param {string} [spec.className] What the dark-ground swap addresses it by.
 * @returns {string} One img tag.
 */
function image({
  src,
  alt,
  width,
  height,
  ground,
  ink,
  fluid = false,
  cutout = false,
  className = '',
}) {
  const box = fluid
    ? `width:100%;max-width:${width}px;height:auto;`
    : `width:${width}px;height:${height}px;`
  return (
    `<img src="${esc(src)}" alt="${esc(alt)}" ` +
    (className ? `class="${className}" ` : '') +
    `width="${width}" height="${height}" ` +
    `style="display:block;${box}border:0;outline:none;text-decoration:none;` +
    (cutout ? '' : `background-color:${ground};`) +
    `text-align:center;` +
    `${type({ size: META_SIZE, height: 1.5, color: ink })};">`
  )
}

/**
 * Both ink versions of a cutout mark; a dark-mode media query (and Outlook.com's body attribute)
 * swaps them. Outlook desktop is held to the light one by a conditional comment.
 *
 * @param {object} spec The two cuts and the box they share.
 * @param {string} spec.light Absolute URL of the cut for a light ground.
 * @param {string} spec.dark Absolute URL of the cut for a dark one.
 * @param {string} spec.alt What the mark says, which is what a reader gets instead.
 * @param {number} spec.width Drawn width in pixels.
 * @param {number} spec.height Drawn height in pixels.
 * @param {string} spec.ink The colour its alt text is set in.
 * @returns {string} Both marks, one of them hidden.
 */
function markOnEitherGround({ light, dark, alt, width, height, ink }) {
  const cut = { alt, width, height, ink, cutout: true }
  return (
    image({ ...cut, src: light, className: INK_LIGHT }) +
    '<!--[if !mso]><!-->' +
    `<div class="${INK_DARK}" style="display:none;max-height:0;overflow:hidden;">` +
    image({ ...cut, src: dark }) +
    '</div>' +
    '<!--<![endif]-->'
  )
}

/** One row of a stacked table, which is how vertical space is held. */
const cell = (content, style, attributes = '') =>
  `<tr><td ${attributes}style="${style}">${content}</td></tr>`

/** Rows stacked in a full-width table, the layout primitive everything uses. */
const stack = rows =>
  '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" ' +
  `style="border-collapse:collapse;width:100%;">${rows.filter(Boolean).join('')}</table>`

/** One band of the sheet, holding its own padding and its own ground. */
const band = (content, { padding, ground, rule }) =>
  `<tr><td bgcolor="${ground}" style="background-color:${ground};${rule ? `border-top:1px solid ${rule};` : ''}padding:${padding};">${content}</td></tr>`

/** A band's padding, from its top and bottom steps, at the sheet's own inset. */
const pad = (top, bottom = 0) => `${top}px ${SHEET_PAD}px ${bottom}px ${SHEET_PAD}px`

/** A label on the left and its scope on the right. Each is short enough to fit half of a 320px sheet. */
function labelRow({ left, right, leftColor, rightColor, ground, size = LABEL_SIZE }) {
  const on = `background-color:${ground};`
  return (
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" ' +
    `bgcolor="${ground}" style="border-collapse:collapse;width:100%;${on}"><tr>` +
    `<td align="left" bgcolor="${ground}" style="${on}${label(leftColor, size)};">${esc(left)}</td>` +
    (right
      ? `<td align="right" bgcolor="${ground}" style="${on}${label(rightColor, size === LABEL_SIZE ? LABEL_SM_SIZE : size)};">${esc(right)}</td>`
      : '') +
    '</tr></table>'
  )
}

/**
 * The short accent rule and label that open a band. The rule is its own one-pixel table because
 * a cell beside the label would grow to the label's height and draw a block.
 */
function eyebrow(text, { color, rule, ground }) {
  const on = `background-color:${ground};`
  const hairline =
    '<table role="presentation" width="32" cellpadding="0" cellspacing="0" border="0" ' +
    `style="border-collapse:collapse;width:32px;"><tr>` +
    `<td height="1" bgcolor="${rule}" style="height:1px;line-height:1px;font-size:1px;` +
    `background-color:${rule};">&nbsp;</td></tr></table>`

  return (
    '<table role="presentation" cellpadding="0" cellspacing="0" border="0" ' +
    `bgcolor="${ground}" style="border-collapse:collapse;${on}"><tr>` +
    `<td width="32" valign="middle" bgcolor="${ground}" style="width:32px;${on}` +
    `line-height:0;font-size:0;">${hairline}</td>` +
    `<td width="12" bgcolor="${ground}" style="width:12px;font-size:1px;line-height:1px;${on}">&nbsp;</td>` +
    `<td valign="middle" bgcolor="${ground}" style="${on}${label(color)};">${esc(text)}</td>` +
    '</tr></table>'
  )
}

/** The mark and where the studio trades, on the slab the message opens with. */
function masthead() {
  const mark = image({
    src: WORDMARK.src,
    alt: 'TaylorURL',
    width: WORDMARK.width,
    height: WORDMARK.height,
    ground: SLAB,
    ink: SLAB_INK,
    cutout: true,
  })

  const annotation = ANNOTATION.map(
    line =>
      `<div style="${label(SLAB_INK_MUTE, LABEL_SM_SIZE)};line-height:1.7;">${esc(line)}</div>`
  ).join('')

  return band(
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" ' +
      `bgcolor="${SLAB}" style="border-collapse:collapse;width:100%;background-color:${SLAB};"><tr>` +
      `<td align="left" valign="middle" bgcolor="${SLAB}" style="background-color:${SLAB};line-height:0;font-size:0;">${mark}</td>` +
      `<td align="right" valign="middle" bgcolor="${SLAB}" style="background-color:${SLAB};">${annotation}</td>` +
      '</tr></table>',
    { padding: pad(26, 26), ground: SLAB }
  )
}

function lede({ marker, greeting, lines }) {
  return band(
    stack([
      cell(eyebrow(marker, { color: ACCENT, rule: ACCENT, ground: SHEET }), 'padding:0 0 20px 0'),
      cell(esc(`Hi ${greeting},`), type({ size: LEAD_SIZE, weight: 500, height: 1.5, color: INK })),
      ...lines.map(line =>
        cell(
          esc(line),
          `${type({ size: BODY_SIZE, height: 1.65, color: INK_SOFT })};padding-top:14px`
        )
      ),
    ]),
    { padding: pad(34), ground: SHEET }
  )
}

function prose(paragraphs, { top }) {
  return band(
    stack(
      paragraphs.map((paragraph, index) =>
        cell(
          esc(paragraph),
          `${type({ size: BODY_SIZE, height: 1.65, color: INK_SOFT })};padding-top:${index === 0 ? 0 : 14}px`
        )
      )
    ),
    { padding: pad(top), ground: SHEET }
  )
}

/** The reader's home page capture, the same shape as the client previews below. */
function siteShot(site) {
  // No capture, no empty frame: an unfilled box looks like a broken message.
  if (!site.shot) return ''
  return (
    '<tr><td style="padding:0;font-size:0;line-height:0;">' +
    image({
      src: site.shot,
      alt: `The home page of ${site.name}`,
      width: PREVIEW_WIDTH,
      height: PREVIEW_HEIGHT,
      ground: PAGE,
      ink: INK_MUTE,
      fluid: true,
    }) +
    '</td></tr>'
  )
}

const SUPPORT_COLUMNS = 3

/**
 * Other categories the same report marked short. Labels and figures are separate rows so the
 * figures share a baseline; always three columns so one entry doesn't stretch. Plain ink only:
 * color is reserved for the main reading's band.
 */
function supportRow(entries) {
  const width = `${Math.floor(100 / SUPPORT_COLUMNS)}%`
  const on = `background-color:${PAGE};`
  const spare = SUPPORT_COLUMNS - entries.length
  const across = (content, style) =>
    entries
      .map(
        entry =>
          `<td width="${width}" align="left" bgcolor="${PAGE}" ` +
          `style="width:${width};${on}${style};">${content(entry)}</td>`
      )
      .join('') +
    (spare
      ? `<td width="${spare * Math.floor(100 / SUPPORT_COLUMNS)}%" bgcolor="${PAGE}" ` +
        `style="${on}font-size:1px;line-height:1px;">&nbsp;</td>`
      : '')

  const heads = across(
    entry => esc(entry.label),
    `${label(INK_FAINT, LABEL_SM_SIZE)};padding:0 10px 0 0`
  )
  const figures = across(
    entry => esc(entry.value),
    `${type({ size: SUPPORT_SIZE, weight: 600, height: 1.2, color: INK, track: '-0.02em' })};padding:6px 10px 0 0`
  )

  return (
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" ' +
    `bgcolor="${PAGE}" style="border-collapse:collapse;width:100%;${on}">` +
    `<tr>${heads}</tr><tr>${figures}</tr></table>`
  )
}

/** How to re-run the reading. Plain ink, not the accent, which is reserved for the one call to action. */
function verifyNote(note) {
  const link =
    `<a href="${esc(note.href)}" style="color:${INK};text-decoration:underline;">` +
    `${esc(note.link)}</a>`
  return stack([
    cell(
      labelRow({
        left: note.label,
        right: note.meta,
        leftColor: INK_FAINT,
        rightColor: INK_FAINT,
        ground: PAGE,
        size: LABEL_SM_SIZE,
      }),
      'padding:0 0 10px 0'
    ),
    cell(
      `${esc(note.lead)} ${link}. ${esc(note.tail)}`,
      `padding:0;${type({ size: BODY_SM_SIZE, height: 1.6, color: INK_SOFT })}`
    ),
  ])
}

/**
 * The reading as one bordered block: capture, band strip, figure, meaning, other shortfalls, and
 * how to check it. Long values drop a size so a phone still fits them on one line.
 */
function figureBlock(figure) {
  const tone = BANDS[figure.band] ?? BANDS.plain
  const size = String(figure.value).length > 3 ? FIGURE_SIZE_LONG : FIGURE_SIZE

  const strip =
    `<tr><td bgcolor="${tone.wash}" style="background-color:${tone.wash};` +
    `border-bottom:1px solid ${tone.edge};padding:12px 18px;">` +
    labelRow({
      left: figure.label,
      right: figure.meta,
      leftColor: tone.ink,
      rightColor: INK_FAINT,
      ground: tone.wash,
    }) +
    '</td></tr>'

  const reading =
    `<tr><td bgcolor="${SHEET}" style="background-color:${SHEET};padding:26px 18px 24px 18px;">` +
    stack([
      cell(
        esc(figure.value),
        type({ size, weight: 700, height: 1.02, color: tone.ink, track: '-0.04em' })
      ),
      figure.unit && cell(esc(figure.unit), `${label(tone.ink)};padding-top:12px`),
    ]) +
    '</td></tr>'

  const meaning =
    `<tr><td bgcolor="${SHEET}" style="background-color:${SHEET};` +
    `border-top:1px solid ${HAIRLINE};padding:16px 18px 18px 18px;` +
    `${type({ size: BODY_SM_SIZE, height: 1.6, color: INK_SOFT })};">${esc(figure.meaning)}</td></tr>`

  const foot = (content, style) =>
    `<tr><td bgcolor="${PAGE}" style="background-color:${PAGE};` +
    `border-top:1px solid ${HAIRLINE};${style}">${content}</td></tr>`

  const support = figure.also?.length
    ? foot(
        stack([
          cell(
            labelRow({
              left: 'Also Under 90',
              right: 'Same Report',
              leftColor: INK_FAINT,
              rightColor: INK_FAINT,
              ground: PAGE,
              size: LABEL_SM_SIZE,
            }),
            'padding:0 0 10px 0'
          ),
          cell(supportRow(figure.also), 'padding:0'),
        ]),
        'padding:14px 18px 16px 18px;'
      )
    : ''

  const note = figure.note ? foot(verifyNote(figure.note), 'padding:14px 18px 16px 18px;') : ''

  const block =
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" ' +
    `bgcolor="${SHEET}" style="border-collapse:collapse;width:100%;background-color:${SHEET};` +
    `border:1px solid ${HAIRLINE_STRONG};">` +
    `${figure.site ? siteShot(figure.site) : ''}${strip}${reading}${meaning}${support}${note}</table>`

  return band(block, { padding: pad(30), ground: SHEET })
}

/** The sign-off: portrait, name, studio and short bio, matching the site's own pages. */
function signOff() {
  return band(
    bioBlock({
      sans: SANS,
      ink: INK,
      body: INK_SOFT,
      hairline: HAIRLINE_STRONG,
      subtitle: SIGNATURE.studio,
      subtitleStyle: label(INK_FAINT, LABEL_SM_SIZE),
    }),
    { padding: pad(26), ground: SHEET }
  )
}

function sectionHead(title, meta) {
  return band(
    stack([
      cell(
        labelRow({
          left: title,
          right: meta,
          leftColor: ACCENT,
          rightColor: INK_FAINT,
          ground: SHEET,
        }),
        `padding-bottom:12px;border-bottom:1px solid ${HAIRLINE}`
      ),
    ]),
    { padding: pad(36), ground: SHEET }
  )
}

/** A client's quote, set under the site it is about so the reader can check it. */
function reviewQuote(review) {
  const words = stack([
    cell(`“${esc(review.quote)}”`, type({ size: BODY_SM_SIZE, height: 1.6, color: INK_SOFT })),
    cell(esc(review.name), `${label(INK_FAINT, LABEL_SM_SIZE)};padding-top:10px`),
  ])

  return (
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" ' +
    'style="border-collapse:collapse;width:100%;"><tr>' +
    `<td style="border-left:2px solid ${HAIRLINE_STRONG};padding:0 0 0 14px;">${words}</td>` +
    '</tr></table>'
  )
}

/** The review platform and rating, said once for the set; the rating is text so it survives images off. */
function reviewSource() {
  const mark = markOnEitherGround({
    light: TRUSTPILOT.src,
    dark: TRUSTPILOT.darkSrc,
    alt: 'Trustpilot',
    width: TRUSTPILOT.width,
    height: TRUSTPILOT.height,
    ink: INK_MUTE,
  })

  return (
    '<table role="presentation" cellpadding="0" cellspacing="0" border="0" ' +
    `bgcolor="${PAGE}" style="border-collapse:collapse;background-color:${PAGE};"><tr>` +
    `<td valign="middle" bgcolor="${PAGE}" style="background-color:${PAGE};line-height:0;font-size:0;">${mark}</td>` +
    `<td width="16" bgcolor="${PAGE}" style="width:16px;font-size:1px;line-height:1px;background-color:${PAGE};">&nbsp;</td>` +
    `<td valign="middle" bgcolor="${PAGE}" style="background-color:${PAGE};${label(INK_FAINT, LABEL_SM_SIZE)};">${esc(REVIEW_RATING)}</td>` +
    '</tr></table>'
  )
}

/**
 * The client sites as one ruled block. Name, town, address and quote are text under each preview,
 * so nothing is lost with images off.
 */
function workMesh(projects) {
  const cells = projects.map((project, index) => {
    const preview = `${SITE}${portfolioEmailPreviewSrc(project)}`
    const picture =
      `<a href="${esc(project.url)}" style="display:block;color:${INK_MUTE};text-decoration:none;">` +
      image({
        src: preview,
        alt: `A preview of the ${project.name} website`,
        width: PREVIEW_WIDTH,
        height: PREVIEW_HEIGHT,
        ground: PAGE,
        ink: INK_MUTE,
        fluid: true,
      }) +
      '</a>'

    // The top rule of each later site is the divider, so no hairline doubles the border.
    const divider = index === 0 ? '' : `border-top:1px solid ${HAIRLINE};`

    const details = stack([
      cell(
        esc(project.name),
        type({ size: LEAD_SIZE + 1, weight: 600, height: 1.3, color: INK, track: '-0.02em' })
      ),
      cell(esc(project.place), `${label(INK_FAINT, LABEL_SM_SIZE)};padding-top:6px`),
      cell(
        `<a href="${esc(project.url)}" style="color:${ACCENT};text-decoration:none;">${esc(project.displayUrl)}</a>`,
        `${type({ size: FINE_SIZE, weight: 600, height: 1.45, color: ACCENT, face: MONO })};padding-top:10px`
      ),
      project.review && cell(reviewQuote(project.review), 'padding-top:16px'),
    ])

    return (
      `<tr><td style="${divider}padding:0;font-size:0;line-height:0;">${picture}</td></tr>` +
      `<tr><td style="padding:16px 18px 18px 18px;">${details}</td></tr>`
    )
  })

  const source = projects.some(project => project.review)
    ? `<tr><td bgcolor="${PAGE}" style="background-color:${PAGE};` +
      `border-top:1px solid ${HAIRLINE};padding:14px 18px;">${reviewSource()}</td></tr>`
    : ''

  const shell =
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" ' +
    `bgcolor="${SHEET}" style="border-collapse:collapse;width:100%;background-color:${SHEET};` +
    `border:1px solid ${HAIRLINE};">${cells.join('')}${source}</table>`

  return band(shell, { padding: pad(16), ground: SHEET })
}

/**
 * The one button, on the closing slab. Drawn twice: a VML shape for Outlook and a table for every
 * other client, each hidden from the other by conditional comments.
 */
function ctaBlock({ headline, action, phone, href = START_URL }) {
  const buttonType = type({
    size: FINE_SIZE,
    weight: 600,
    height: 1.2,
    color: ON_ACCENT,
    face: MONO,
    track: '0.18em',
    caps: true,
  })

  const outlook =
    '<!--[if mso]>' +
    '<v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" ' +
    `href="${esc(href)}" style="height:50px;v-text-anchor:middle;width:214px;" arcsize="0%" ` +
    `strokecolor="${ACCENT_FILL}" fillcolor="${ACCENT_FILL}"><w:anchorlock/>` +
    `<center style="color:${ON_ACCENT};font-family:${MONO};font-size:${FINE_SIZE}px;` +
    `font-weight:600;letter-spacing:2px;">${esc(action.toUpperCase())}</center>` +
    '</v:roundrect><![endif]-->'

  const everywhereElse =
    '<!--[if !mso]><!-->' +
    '<table role="presentation" cellpadding="0" cellspacing="0" border="0" ' +
    'style="border-collapse:collapse;"><tr>' +
    `<td align="center" bgcolor="${ACCENT_FILL}" style="background-color:${ACCENT_FILL};">` +
    `<a href="${esc(href)}" style="display:block;padding:17px 30px;text-decoration:none;${buttonType};">` +
    `${esc(action)}</a></td></tr></table>` +
    '<!--<![endif]-->'

  const routes = [
    esc(REPLY_REACHES),
    phone
      ? `Or call <a href="${esc(dial(phone))}" style="color:${SLAB_ACCENT};text-decoration:none;">${esc(phone)}</a>.`
      : '',
  ]
    .filter(Boolean)
    .join(' ')

  const alternative = cell(
    routes,
    `${type({ size: META_SIZE, height: 1.5, color: SLAB_INK_MUTE })};padding-top:16px`
  )

  return band(
    stack([
      cell(
        eyebrow('// Next Step', { color: SLAB_ACCENT, rule: SLAB_ACCENT, ground: SLAB }),
        'padding:0 0 18px 0'
      ),
      cell(
        esc(headline),
        `${type({ size: HEAD_SIZE, weight: 600, height: 1.2, color: SLAB_INK, track: '-0.03em' })};padding-bottom:22px`
      ),
      cell(outlook + everywhereElse, 'padding:0'),
      alternative,
    ]),
    { padding: pad(34, 34), ground: SLAB }
  )
}

function footer({ phone, unsubscribe }) {
  const link = (href, text, color) =>
    `<a href="${esc(href)}" style="color:${color};text-decoration:none;">${esc(text)}</a>`

  const control =
    '<table role="presentation" cellpadding="0" cellspacing="0" border="0" ' +
    'style="border-collapse:collapse;"><tr>' +
    `<td align="center" bgcolor="${PAGE}" style="background-color:${PAGE};` +
    `border:1px solid ${HAIRLINE_STRONG};">` +
    `<a href="${esc(unsubscribe)}" style="display:block;padding:12px 20px;text-decoration:none;` +
    `${label(INK_SOFT, LABEL_SIZE)};">Unsubscribe</a></td></tr></table>`

  return band(
    stack([
      cell(esc(SIGNATURE.studio), label(INK)),
      phone &&
        cell(
          link(dial(phone), phone, INK_SOFT),
          `${type({ size: META_SIZE, height: 1.6, color: INK_SOFT })};padding-top:12px`
        ),
      ...CONTACT_EMAILS.map(email =>
        cell(
          link(`mailto:${email}`, email, INK_SOFT),
          `${type({ size: META_SIZE, height: 1.6, color: INK_SOFT })};padding-top:2px`
        )
      ),
      unsubscribe && cell(control, `padding-top:20px;border-top:1px solid ${HAIRLINE}`),
      unsubscribe &&
        cell(
          'One click takes this address off the list.',
          `${type({ size: FINE_SIZE, height: 1.55, color: INK_MUTE })};padding-top:12px`
        ),
    ]),
    { padding: pad(22, 26), ground: PAGE, rule: HAIRLINE }
  )
}

/**
 * The HTML document around the bands. Every cell paints its own ground so dark-mode clients
 * don't invert it. The head's one style block swaps the cutout marks on dark themes
 * (`[data-ogsc]` is Outlook.com's signal); everything else stays inline so no client strips it.
 */
function shell({ subject, preheader, bands, tracker = '' }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="x-ua-compatible" content="ie=edge">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${esc(subject)}</title>
<style>
@media (prefers-color-scheme: dark) {
.${INK_LIGHT} { display: none !important; }
.${INK_DARK} { display: block !important; max-height: none !important; overflow: visible !important; }
}
[data-ogsc] .${INK_LIGHT} { display: none !important; }
[data-ogsc] .${INK_DARK} { display: block !important; max-height: none !important; overflow: visible !important; }
</style>
</head>
<body style="margin:0;padding:0;width:100%;background-color:${PAGE};-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;color:${PAGE};">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${PAGE}" style="border-collapse:collapse;width:100%;background-color:${PAGE};">
<tr><td align="center" style="padding:32px 12px;">
<table role="presentation" width="${SHEET_WIDTH}" cellpadding="0" cellspacing="0" border="0" bgcolor="${SHEET}" style="border-collapse:collapse;width:100%;max-width:${SHEET_WIDTH}px;background-color:${SHEET};border:1px solid ${HAIRLINE};">
${bands.join('\n')}
</table>
</td></tr>
</table>
${tracker}
</body>
</html>`
}

/**
 * @param {object} message Content object shared with `renderText`.
 * @returns {string} A complete HTML document.
 */
export function renderHtml(message) {
  const { figure, work, contact } = message
  const track = message.track || null
  const origin = message.origin || OUTREACH_ORIGIN

  // The capture is fetched through the studio's open endpoint so loading it records the open.
  const seen =
    figure && track && figure.site?.shot
      ? { ...figure, site: { ...figure.site, shot: trackedImage(track, origin) } }
      : figure

  // Messages without a capture (no site, or no figure) carry the tracking pixel instead.
  const tracker = track && !figure?.site?.shot ? openSquare(track, origin) : ''

  return shell({
    subject: message.subject,
    preheader: figure?.meaning ?? message.after?.[0] ?? message.lines?.[0] ?? message.subject,
    tracker,
    bands: [
      masthead(),
      lede({ marker: message.marker, greeting: message.greeting, lines: message.lines }),
      figure ? figureBlock(seen) : '',
      prose(message.after, { top: 26 }),
      signOff(),
      work.length ? sectionHead('Live Work', 'Southeast Texas') : '',
      work.length ? workMesh(work) : '',
      ctaBlock({
        headline: message.close,
        action: 'Start a Project',
        phone: contact.phone,
        href: startUrl(track, origin),
      }),
      footer(contact),
    ].filter(Boolean),
  })
}

/**
 * The plain-text half, from the same content object as `renderHtml`.
 * @param {object} message Content object shared with `renderHtml`.
 * @returns {string} The message as text.
 */
export function renderText(message) {
  const { figure, work, contact } = message
  const paragraphs = items => items.flatMap((item, index) => (index ? ['', item] : [item]))
  const lines = [`Hi ${message.greeting},`, '', ...paragraphs(message.lines), '']

  if (figure) {
    if (figure.site) lines.push('THE PAGE MEASURED', figure.site.url, '')

    lines.push(`${figure.label.toUpperCase()} (${figure.meta.toUpperCase()})`)
    lines.push([figure.value, figure.unit].filter(Boolean).join(' '))
    lines.push(figure.meaning, '')

    if (figure.also?.length) {
      lines.push('ALSO UNDER 90 (SAME REPORT)')
      for (const entry of figure.also) lines.push(`${entry.label} ${entry.value}`)
      lines.push('')
    }
    // The address gets its own line so a mail client's auto-link doesn't swallow the period.
    if (figure.note) {
      lines.push(`${figure.note.label.toUpperCase()} (${figure.note.meta.toUpperCase()})`)
      lines.push(`${figure.note.lead} the link below. ${figure.note.tail}`, figure.note.href, '')
    }
  }

  lines.push(...paragraphs(message.after), '')
  lines.push(SIGNATURE.name, SIGNATURE.studio, '', bioText(), '')

  if (work.length) {
    lines.push('LIVE WORK', '')
    for (const project of work) {
      lines.push(`${project.name} - ${project.place}`, project.url)
      if (project.review) lines.push(`"${project.review.quote}"`, project.review.name)
      lines.push('')
    }
    if (work.some(project => project.review)) {
      lines.push(`Trustpilot, ${REVIEW_RATING.toLowerCase()}.`, '')
    }
  }

  lines.push(message.close)
  lines.push(
    `Start a project: ${startUrl(message.track || null, message.origin || OUTREACH_ORIGIN)}`
  )
  lines.push(REPLY_REACHES)
  if (contact.phone) lines.push(`Or call ${contact.phone}.`)

  lines.push('', SIGNATURE.studio)
  if (contact.phone) lines.push(contact.phone)
  lines.push(...CONTACT_EMAILS)

  if (contact.unsubscribe) {
    lines.push('', `Unsubscribe: ${contact.unsubscribe}`)
    lines.push('One click takes this address off the list.')
  }

  return lines.join('\n')
}

// The plain letter looks typed: paragraphs, the drawn email signature, an optional postscript and
// the unsubscribe line. Muted grey #706e68 holds 4.84:1 on the sheet.
const PLAIN_INK = '#141413'
const PLAIN_MUTE = '#706e68'
const PLAIN_TYPE = `font-family:${SANS};font-size:15px;line-height:1.6;color:${PLAIN_INK};`
const PLAIN_LINK = /https?:\/\/[^\s<]+/g

/** The studio's drawn email signature. 2x for retina, transparent so dark clients paint behind it. */
const PLAIN_SIGNATURE = {
  src: `${SITE}/images/email/signature.png`,
  width: 280,
  height: 61,
}

/** Minutes from midnight. */
const MIDDAY = 12 * 60

/**
 * Morning or afternoon on the reader's clock (Central; all recipients are in Southeast Texas).
 * Takes the moment as an argument so a draft and its later check greet the same way.
 * @param {Date} at The moment the letter is written for.
 * @returns {'morning'|'afternoon'}
 */
export function partOfDay(at) {
  return clockIn(at).minutes < MIDDAY ? 'morning' : 'afternoon'
}

/** The address shown for a link: no scheme, no tracking tags, so the letter still reads as typed. */
const shownAs = href =>
  href
    .replace(/^https?:\/\//i, '')
    .split(/[?#]/)[0]
    .replace(/\/$/, '')

/** One paragraph: line breaks kept, addresses made links. Unstyled leaves fonts and colors to the mail client. */
function plainParagraph(text, styled = true) {
  const html = esc(text)
    .split('\n')
    .map(line =>
      line.replace(PLAIN_LINK, href =>
        styled
          ? `<a href="${href}" style="color:${PLAIN_INK};">${shownAs(href)}</a>`
          : `<a href="${href}">${shownAs(href)}</a>`
      )
    )
    .join('<br>')
  return styled ? `<p style="margin:0 0 16px 0;${PLAIN_TYPE}">${html}</p>` : `<p>${html}</p>`
}

/**
 * The postscript under the signature. Links are words, not addresses, because a long profile URL
 * mid-sentence stops reading as typed.
 *
 * @param {{parts: Array<string|{text: string, href: string}>}} postscript
 * @param {string} linkStyle The inline style each link carries, or '' for none.
 */
function postscriptHtml(postscript, linkStyle) {
  return postscript.parts
    .map(part =>
      typeof part === 'string'
        ? esc(part)
        : `<a href="${esc(part.href)}"${linkStyle ? ` style="${linkStyle}"` : ''}>${esc(part.text)}</a>`
    )
    .join('')
}

/**
 * The postscript as plain text: the sentence, then each linked address on its own line.
 * @param {{parts: Array<string|{text: string, href: string}>}} postscript
 */
export function postscriptText(postscript) {
  const sentence = postscript.parts
    .map(part => (typeof part === 'string' ? part : part.text))
    .join('')
  const addresses = postscript.parts.filter(part => typeof part !== 'string').map(part => part.href)
  return [sentence, ...addresses].join('\n')
}

/** "Hi Maria," reads like a local note; "Good afternoon, Maria," reads like a mass mailing. */
const plainGreeting = name => (name ? `Hi ${name},` : 'Hi,')

/** The plain letter's paragraphs, with an optional linked screenshot after the paragraph `shot.after` names. */
function plainBody(message, styled) {
  const blocks = message.paragraphs.map(text => plainParagraph(text, styled))
  const shot = message.shot
  if (shot?.src && shot?.href) {
    const image = styled
      ? `<img src="${esc(shot.src)}" alt="${esc(shot.alt || '')}" width="560" ` +
        'style="display:block;width:100%;max-width:560px;height:auto;border:0;border-radius:8px;">'
      : `<img src="${esc(shot.src)}" alt="${esc(shot.alt || '')}" width="560" style="max-width:100%;height:auto;">`
    const linked = styled
      ? `<p style="margin:0 0 16px 0;"><a href="${esc(shot.href)}" style="display:block;text-decoration:none;">${image}</a></p>`
      : `<p><a href="${esc(shot.href)}">${image}</a></p>`
    const after = Math.min(Math.max(0, shot.after ?? 0), blocks.length - 1)
    blocks.splice(after + 1, 0, linked)
  }
  return blocks.join('\n')
}

/**
 * @param {object} message Content object shared with `renderPlainText`.
 * @returns {string} A complete HTML document.
 */
export function renderPlainHtml(message) {
  const { contact } = message
  const styled = message.styled !== false
  const track = message.track || null
  const tracker = track ? openSquare(track, message.origin || OUTREACH_ORIGIN) : ''
  // The name and studio go in the alt text so a client blocking images still shows a signed letter.
  const drawn =
    `<img src="${esc(PLAIN_SIGNATURE.src)}" alt="${esc(`${SIGNATURE.name}, ${SIGNATURE.studio}`)}" ` +
    `width="${PLAIN_SIGNATURE.width}" height="${PLAIN_SIGNATURE.height}" ` +
    `style="display:block;width:${PLAIN_SIGNATURE.width}px;height:${PLAIN_SIGNATURE.height}px;` +
    `max-width:100%;border:0;">`
  const signature = contact.site
    ? `<a href="${esc(contact.site)}" style="display:inline-block;text-decoration:none;">${drawn}</a>`
    : drawn
  const postscript = message.postscript?.parts?.length ? message.postscript : null
  // The footer stays: filters and readers distrust a cold message that names no registered business.
  const off =
    `<p style="margin:28px 0 0 0;font-family:${SANS};font-size:12px;line-height:1.5;color:${PLAIN_MUTE};">` +
    esc(TRADING_LINE) +
    (contact.unsubscribe
      ? `<br><a href="${esc(contact.unsubscribe)}" style="color:${PLAIN_MUTE};">Unsubscribe</a>`
      : '') +
    '</p>'

  // Unstyled: same words, signature and footer, but no fonts or colors, so it reads like typed mail.
  if (!styled) {
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(message.subject)}</title>
</head>
<body>
<p>${esc(plainGreeting(message.greeting, message.at))}</p>
${plainBody(message, false)}
<div>${signature}</div>
${postscript ? `<p>${postscriptHtml(postscript, '')}</p>\n` : ''}<p>${esc(TRADING_LINE)}${
      contact.unsubscribe ? `<br><a href="${esc(contact.unsubscribe)}">Unsubscribe</a>` : ''
    }</p>
${tracker}
</body>
</html>`
  }

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(message.subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:${SHEET};">
<div style="max-width:560px;padding:20px 16px;">
<p style="margin:0 0 16px 0;${PLAIN_TYPE}">${esc(plainGreeting(message.greeting, message.at))}</p>
${plainBody(message, true)}
<p style="margin:0;line-height:0;font-size:0;">${signature}</p>
${
  postscript
    ? `<p style="margin:20px 0 0 0;${PLAIN_TYPE}">${postscriptHtml(postscript, `color:${PLAIN_INK};`)}</p>\n`
    : ''
}${off}
</div>
${tracker}
</body>
</html>`
}

/**
 * @param {object} message Content object shared with `renderPlainHtml`.
 * @returns {string} The message as text.
 */
export function renderPlainText(message) {
  const { contact } = message
  const lines = [plainGreeting(message.greeting, message.at), '']
  for (const paragraph of message.paragraphs) lines.push(paragraph, '')
  lines.push(SIGNATURE.name, SIGNATURE.studio)
  if (contact.phone) lines.push(contact.phone)
  if (contact.site) lines.push(shownAs(contact.site))
  if (message.postscript?.parts?.length) lines.push('', postscriptText(message.postscript))
  lines.push('', TRADING_LINE)
  if (contact.unsubscribe) lines.push(`Unsubscribe: ${contact.unsubscribe}`)
  return lines.join('\n')
}

const PERSONAL_INK = '#1f1f23'
const PERSONAL_LINK = '#1a56db'
const PERSONAL_PARAGRAPH = 'margin:0 0 14px 0;'

function personalBlock(block) {
  if (block.image) {
    const { src, href, alt = '', width = 560 } = block.image
    const picture =
      `<img src="${esc(src)}" alt="${esc(alt)}" width="${width}" ` +
      `style="display:block;width:${width}px;max-width:100%;height:auto;border:0;">`
    return `<p style="${PERSONAL_PARAGRAPH}"><a href="${esc(href)}" style="display:block;text-decoration:none;">${picture}</a></p>`
  }
  if (block.link) {
    const lead = block.lead ? esc(block.lead) : ''
    return `<p style="${PERSONAL_PARAGRAPH}">${lead}<a href="${esc(block.link)}" style="color:${PERSONAL_LINK};">${shownAs(block.link)}</a></p>`
  }
  const html = esc(block.text)
    .split('\n')
    .map(line =>
      line.replace(
        PLAIN_LINK,
        href => `<a href="${href}" style="color:${PERSONAL_LINK};">${shownAs(href)}</a>`
      )
    )
    .join('<br>')
  return `<p style="${PERSONAL_PARAGRAPH}">${html}</p>`
}

/**
 * The personal letter, written for one business: only its blocks, the drawn signature, an
 * optional postscript and the open pixel. No template greeting, trading line, unsubscribe link or
 * background. A block is `{ text }`, `{ link }` (an address on its own line) or `{ image }`.
 * @param {{subject: string, blocks: object[], track?: string, postscript?: object}} message
 * @returns {string} A complete HTML document.
 */
export function renderPersonalHtml(message) {
  const tracker = message.track ? openSquare(message.track, message.origin) : ''
  const signature =
    `<img src="${esc(PLAIN_SIGNATURE.src)}" ` +
    `alt="${esc(`${BIO_NAME}, ${BIO_TITLE}, taylorurl.com, Baytown, TX, ${BIO_PHONE}`)}" ` +
    `width="${PLAIN_SIGNATURE.width}" height="${PLAIN_SIGNATURE.height}" ` +
    `style="display:block;width:${PLAIN_SIGNATURE.width}px;height:${PLAIN_SIGNATURE.height}px;max-width:100%;border:0;">`
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(message.subject)}</title>
</head>
<body style="margin:0;padding:0;">
<div style="max-width:580px;padding:20px 16px;font-family:${SANS};font-size:15px;line-height:1.55;color:${PERSONAL_INK};">
${message.blocks.map(personalBlock).join('\n')}
<p style="margin:22px 0 0 0;line-height:0;font-size:0;">${signature}</p>
${
  message.postscript?.parts?.length
    ? `<p style="margin:18px 0 0 0;">${postscriptHtml(message.postscript, `color:${PERSONAL_LINK};`)}</p>\n`
    : ''
}</div>
${tracker}
</body>
</html>`
}

/**
 * Plain text of the personal letter: images left out, the signature typed out.
 * @param {{blocks: object[]}} message
 * @returns {string}
 */
export function renderPersonalText(message) {
  const lines = []
  for (const block of message.blocks) {
    if (block.image) continue
    lines.push(block.link ? `${block.lead ?? ''}${block.link}` : block.text, '')
  }
  lines.push(`${BIO_NAME} | ${BIO_TITLE}`, 'taylorurl.com', `Baytown, TX · ${BIO_PHONE}`)
  if (message.postscript?.parts?.length) lines.push('', postscriptText(message.postscript))
  return lines.join('\n')
}

/** Search terms whose portfolio trade slug differs from the term slugified. */
export const TRADE_ALIASES = {
  accountant: 'accounting',
  'auto repair': 'auto-repair',
  'concrete contractor': 'concrete',
  electrician: 'electrical',
  'fencing contractor': 'fencing',
  'go kart track': 'recreation',
  'hvac contractor': 'hvac',
  'industrial contractor': 'industrial',
  plumber: 'plumbing',
  'real estate agency': 'real-estate',
  'roofing contractor': 'roofing',
  'towing service': 'towing',
}

/**
 * Whether a piece of work is really in the business's trade. `workFor` returns the closest work
 * even when nothing matches, so check this before a letter calls it "your line of work".
 * @param {object|null} project An entry as `workFor` returns one.
 * @param {string|null|undefined} trade The business's own trade.
 */
export function sharesTrade(project, trade) {
  const wanted = tradeSlug(trade)
  return Boolean(wanted && project?.trades?.includes(wanted))
}

/**
 * A search term as a portfolio trade slug. When the portfolio files a trade under a different
 * word, add it to TRADE_ALIASES, or the term matches nothing (e.g. "real estate agency").
 */
function tradeSlug(trade) {
  const term = String(trade ?? '')
    .toLowerCase()
    .trim()
  if (!term) return ''
  return (
    TRADE_ALIASES[term] ??
    term
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+/, '')
      .replace(/-+$/, '')
  )
}

function townOf(project) {
  return project.town ?? project.location?.split(',')[0].trim() ?? null
}

/**
 * The line under a site's name: its town, or for a studio product with no town, its sector.
 * @param {object} project Portfolio entry.
 * @returns {string} One short line, already reading as a place or a sector.
 */
function placeOf(project) {
  const town = townOf(project)
  if (town) return `${town}, Texas`
  // The sector is the part of the tagline before the middle dot.
  return String(project.tagline ?? '')
    .split('\u00b7')[0]
    .trim()
}

// Client work needs a town; a studio product is shown only if its owner left a review.
// Quotes are never borrowed from another site.
const SHOWABLE = PORTFOLIO_PROJECTS.filter(project => {
  const review = REVIEWS[project.displayUrl] ?? null
  if (project.kind === 'client') return Boolean(townOf(project))
  return Boolean(review)
}).map(project => ({
  name: project.name,
  town: townOf(project) ?? '',
  place: placeOf(project),
  url: project.url,
  displayUrl: project.displayUrl,
  trades: project.trades,
  review: REVIEWS[project.displayUrl] ?? null,
}))

/**
 * The client sites one prospect is shown: same trade first, then same town, then the rest.
 * @param {{ trade?: string, town?: string }} prospect The business being written to.
 * @returns {Array<object>} Up to three entries, each carrying a name, a town and a link.
 */
export function workFor(prospect) {
  const wanted = tradeSlug(prospect.trade)
  const near = String(prospect.town ?? '')
    .toLowerCase()
    .trim()

  // A review only breaks ties, so the closest work still comes first.
  const rank = project => {
    const closeness =
      wanted && project.trades.includes(wanted)
        ? 0
        : near && project.town.toLowerCase() === near
          ? 1
          : 2
    return closeness * 2 + (project.review ? 0 : 1)
  }

  return [...SHOWABLE].sort((first, second) => rank(first) - rank(second)).slice(0, WORK_SHOWN)
}
