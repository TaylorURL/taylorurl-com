#!/usr/bin/env node
// Messages are rendered, not read from source, so wording that is exported but never drawn fails.

import { confirmationBodies } from '../MailMessageUtility.js'
import { BIO_NAME, BIO_PORTRAIT, bioHtml, bioText } from '../BioUtility.js'
import { renderIssueHtml, renderIssueText } from '../EmailTemplateUtility.js'
import { fail, finish } from '../../../../scripts/harness/checks.js'

const ACCENT = '#1a4ed8'
function carries(what, part, fragment, called = 'the bio') {
  if (!part.includes(fragment)) fail(`${what} does not carry ${called}`)
}

// Checks frame and portrait too, not just the words.
function carriesBio(what, html) {
  carries(`${what} prose`, html, bioHtml({ accent: ACCENT }))
  carries(`${what} name`, html, BIO_NAME)
  carries(`${what} portrait`, html, BIO_PORTRAIT)
}

// An issue with no blocks still draws its footer, where the bio sits.
const issue = { title: 'Check', preheader: '', body: [] }
const newsletter = { issue, unsubscribe: 'https://www.taylorurl.com/unsubscribe?token=t' }

const drawn = { 'newsletter HTML': renderIssueHtml(newsletter) }

carriesBio('newsletter HTML', renderIssueHtml(newsletter))
carries('newsletter text', renderIssueText(newsletter), bioText())

{
  const confirmation = confirmationBodies(
    'https://www.taylorurl.com/subscribe/confirm?token=t',
    'https://www.taylorurl.com/unsubscribe?token=t'
  )

  drawn['confirmation HTML'] = confirmation.html

  carriesBio('confirmation HTML', confirmation.html)
  carries('confirmation text', confirmation.text, bioText())
}

// Outlook on Windows draws no WebP and most clients no SVG; the site's own captures are WebP.
const UNDRAWABLE = ['.webp', '.svg']

for (const [what, html] of Object.entries(drawn)) {
  for (const source of html.matchAll(/src="([^"]+)"/g)) {
    const url = source[1].toLowerCase().split('?')[0]
    const bad = UNDRAWABLE.find(extension => url.endsWith(extension))
    if (bad) fail(`${what} draws a ${bad} image, which mail clients do not: ${source[1]}`)
  }
}

await finish({ hint: 'the wording lives in lib/utils/mail/BioUtility.js' })

console.log(
  'check-email-bio: every family says who wrote it in the one wording, and every image is one a client draws'
)
