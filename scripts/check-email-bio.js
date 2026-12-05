#!/usr/bin/env node
/**
 * Every message the studio sends carries the bio, and all of them carry the
 * same one.
 *
 * Three families of message render independently — outreach builds its own
 * sheet, the newsletter builds another, and the confirmation builds a third.
 * All three are rendered rather than read: a bio that is exported and never
 * drawn into a message is the failure a comparison of the source alone would
 * miss.
 */

import { confirmationBodies } from '../lib/mail/message.js'
import { BIO_NAME, BIO_PORTRAIT, bioHtml, bioText } from '../lib/mail/bio.js'
import { renderIssueHtml, renderIssueText } from '../src/app/utils/emailTemplate.js'
import { compose } from '../api/outreach/send.js'

const ACCENT = '#1a4ed8'
const failures = []

/** Record a failure unless the rendered part carries the fragment. */
function carries(what, part, fragment) {
  if (!part.includes(fragment)) failures.push(`${what} does not carry the bio`)
}

/**
 * The three things every laid-out bio holds: the prose, the name it is written
 * in the voice of, and the portrait beside it. A message that keeps the words
 * and loses the frame passes a check that only reads the sentences.
 */
function carriesBio(what, html) {
  carries(`${what} prose`, html, bioHtml({ accent: ACCENT }))
  carries(`${what} name`, html, BIO_NAME)
  carries(`${what} portrait`, html, BIO_PORTRAIT)
}

// An issue with no blocks still draws its footer, which is where the bio sits.
const issue = { title: 'Check', preheader: '', body: [] }
const newsletter = { issue, unsubscribe: 'https://www.taylorurl.com/unsubscribe?token=t' }

const drawn = { 'newsletter HTML': renderIssueHtml(newsletter) }

carriesBio('newsletter HTML', renderIssueHtml(newsletter))
carries('newsletter text', renderIssueText(newsletter), bioText())

// A whole message from the composer rather than a hand-built content object:
// the proof band draws the client previews, and those are the images most at
// risk of going back to a format nothing opens.
const outreach = compose({
  name: 'Baytown Collision Center',
  town: 'Baytown',
  trade: 'auto body shop',
  website: 'https://www.example-body-shop.com',
  audit_score: 54,
  site_kind: 'site',
  unsub_token: 'check',
})

drawn['outreach HTML'] = outreach.html

carriesBio('outreach HTML', outreach.html)
carries('outreach text', outreach.text, bioText())

if (!/<img[^>]+\/portfolio\//.test(outreach.html)) {
  failures.push('outreach HTML draws no client previews, so their format goes unchecked')
}

{
  const confirmation = confirmationBodies(
    'https://www.taylorurl.com/subscribe/confirm?token=t',
    'https://www.taylorurl.com/unsubscribe?token=t'
  )

  drawn['confirmation HTML'] = confirmation.html

  carriesBio('confirmation HTML', confirmation.html)
  carries('confirmation text', confirmation.text, bioText())
}

// Formats no mail client can be relied on to draw. WebP is absent from every
// Outlook build on Windows and SVG from most clients anywhere, so an image in
// either format is a broken frame for a share of every list this sends to --
// and the site's own captures are WebP, which is one import away from being
// the thing a message points at.
const UNDRAWABLE = ['.webp', '.svg']

for (const [what, html] of Object.entries(drawn)) {
  for (const source of html.matchAll(/src="([^"]+)"/g)) {
    const url = source[1].toLowerCase().split('?')[0]
    const bad = UNDRAWABLE.find(extension => url.endsWith(extension))
    if (bad) failures.push(`${what} draws a ${bad} image, which mail clients do not: ${source[1]}`)
  }
}

if (failures.length) {
  console.error('check-email-bio: failed')
  for (const failure of failures) console.error(`  ${failure}`)
  console.error('  the wording lives in lib/mail/bio.js')
  process.exit(1)
}

console.log('check-email-bio: all three carry the same bio, and every image is one a client draws')
