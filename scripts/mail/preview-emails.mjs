#!/usr/bin/env node
// Sends one of every studio message to the inboxes named with `--to`, rendered by the sending code.
// Also takes --dry-run, --only, --issue and --asset-origin; a send needs RESEND_API_KEY.

import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { FAMILIES, renderFamily } from '../../lib/utils/mail/MailCatalogueUtility.js'
import { renderIssueEmail } from '../../lib/utils/mail/EmailTemplateUtility.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

const RESEND_ENDPOINT = 'https://api.resend.com/emails'
const FROM = 'TaylorURL <newsletter@taylorurl.com>'

// The subject a preview arrives under, so a sample sitting in the studio's own
// inbox cannot be mistaken for a message somebody actually received.
const SUBJECT_PREFIX = '[Preview] '

// The origin every image in a message is served from once it has landed.
const ASSET_ORIGIN = 'https://www.taylorurl.com'

/** Read the flags off the command line. */
function readArguments(argv) {
  const to = []
  let dryRun = false
  let out = null
  let assetOrigin = null
  let issue = null
  const only = []
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === '--to') to.push(argv[(index += 1)])
    else if (argv[index] === '--dry-run') dryRun = true
    else if (argv[index] === '--out') out = argv[(index += 1)]
    else if (argv[index] === '--asset-origin') assetOrigin = argv[(index += 1)]
    else if (argv[index] === '--only') only.push(argv[(index += 1)])
    else if (argv[index] === '--issue') issue = argv[(index += 1)]
  }
  return { to: to.filter(Boolean), dryRun, out, assetOrigin, only: only.filter(Boolean), issue }
}

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://gujgtjqqurildqurpffh.supabase.co'

// One row of `newsletter_issues`, by id, so the real letter is previewed and not only a sample.
async function fetchIssue(id) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!key) throw new Error('SUPABASE_SERVICE_ROLE_KEY is not set.')
  const url = `${SUPABASE_URL}/rest/v1/newsletter_issues?select=*&id=eq.${encodeURIComponent(id)}`
  const response = await fetch(url, { headers: { apikey: key, Authorization: `Bearer ${key}` } })
  if (!response.ok) throw new Error(`the issue could not be read (${response.status})`)
  const [row] = await response.json()
  if (!row) throw new Error(`no issue has the id ${id}`)
  return row
}

/** Both letters one issue draws, named by the side of the list each goes to. */
function issuePreviews(issue) {
  return ['client', 'prospect'].map(audience => {
    const drawn = renderIssueEmail({
      issue,
      subscriber: {
        unsub_token: 'preview',
        source: audience === 'client' ? 'client' : 'taylorurl',
      },
      unsubscribeEndpoint: 'https://www.taylorurl.com/unsubscribe',
    })
    return {
      slug: `newsletter-${audience}`,
      what: `Newsletter issue, the ${audience} copy`,
      subject: drawn.subject,
      html: drawn.html,
      text: drawn.text,
    }
  })
}

// Points image paths at a branch build so new images show before it lands. Links still open the
// live site, since those are what a recipient follows.
function fromBuild(html, origin) {
  return html.split(`${ASSET_ORIGIN}/images/`).join(`${origin.replace(/\/$/, '')}/images/`)
}

/** Every message, rendered by the code that sends it. */
function previews() {
  return FAMILIES.filter(family => family.previewable !== false).map(family => {
    const drawn = renderFamily(family.slug)
    return {
      slug: family.slug,
      what: family.label,
      subject: drawn.subject,
      html: drawn.html,
      text: drawn.text,
    }
  })
}

/** Hand one message to Resend, addressed to every recipient named. */
async function send(preview, to, key) {
  const response = await fetch(RESEND_ENDPOINT, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: FROM,
      to,
      subject: `${SUBJECT_PREFIX}${preview.subject}`,
      html: preview.html,
      text: preview.text,
    }),
  })
  if (!response.ok) throw new Error(`${preview.slug}: resend refused it (${response.status})`)
}

const { to, dryRun, out, assetOrigin, only, issue } = readArguments(process.argv.slice(2))
const drawn = issue ? issuePreviews(await fetchIssue(issue)) : previews()
const rendered = drawn
  .filter(preview => !only.length || only.includes(preview.slug))
  .map(preview =>
    assetOrigin ? { ...preview, html: fromBuild(preview.html, assetOrigin) } : preview
  )

if (only.length && !rendered.length) {
  console.error(`No message is called ${only.join(', ')}.`)
  process.exit(1)
}

if (dryRun) {
  const directory = out ? path.resolve(out) : path.join(root, '.preview-emails')
  mkdirSync(directory, { recursive: true })
  for (const preview of rendered) {
    writeFileSync(path.join(directory, `${preview.slug}.html`), preview.html)
    writeFileSync(path.join(directory, `${preview.slug}.txt`), preview.text)
    console.log(`${preview.slug}  ${preview.subject}`)
  }
  console.log(`\n${rendered.length} message(s) written to ${directory}`)
  process.exit(0)
}

if (!to.length) {
  console.error('Name a recipient with --to, or pass --dry-run to write the files instead.')
  process.exit(1)
}

const key = process.env.RESEND_API_KEY
if (!key) {
  console.error('RESEND_API_KEY is not set. Pass it in with with-credential.py.')
  process.exit(1)
}

if (assetOrigin) console.log(`images served from ${assetOrigin}`)

for (const preview of rendered) {
  await send(preview, to, key)
  console.log(`sent  ${preview.what}  ->  ${to.join(', ')}`)
}
