// Reads the built head, not index.html: the IDs arrive through %SITE_X% tokens.

import { readFileSync } from 'node:fs'
import { pageSource } from '../../../../vite/services/plugins/PageScriptPluginService.js'
import { withSiteHead } from '../../../../vite/services/plugins/SiteHeadPluginService.js'
import { taylorurl, taylorwebsite } from '../../../../lib/constants/site/SiteRegistryConstants.js'
import { adsSendTo } from '../ConversionService.js'
import { counted } from '../../../utils/analytics/CountedUtility.js'
import { fail, finish, is } from '../../../../scripts/harness/CheckRunnerService.js'

const TEMPLATE = pageSource()
const PRIVACY = readFileSync(
  new URL('../../../views/legal/PrivacyView.jsx', import.meta.url),
  'utf8'
)

const ADS_FIELDS = ['adsId', 'adsLeadSendTo', 'adsCallSendTo']

function has(where, haystack, needle) {
  if (!haystack.includes(needle)) fail(`${where}: ${JSON.stringify(needle)} is not there`)
}

const studio = taylorurl
const subsidiary = taylorwebsite
const page = withSiteHead(TEMPLATE, studio)

has('the built head', page, `gtag('config', '${studio.gaId}')`)
has('the built head', page, `gtag('config', '${studio.adsId}')`)

is('tokens left in the built head', /%SITE_[A-Z_]+%/.test(page), false)

// Tags load late, but the router wipes an ad click's ID from the address on the
// first page change, so a paid arrival must skip the wait.
const guard = (() => {
  const at = page.indexOf('location.search')
  if (at < 0) return null
  const before = page.slice(Math.max(0, at - 300), at)
  return page.slice(at, at + 200).includes('fetchTags()') ? before : null
})()

if (!guard) {
  fail('the built head waits on every visitor, including the ones who arrived on an ad')
} else {
  for (const identifier of ['gclid', 'gbraid', 'wbraid']) {
    has('the paid-arrival bypass', guard, identifier)
  }
  for (const marker of ['gad_source', 'gad_campaignid']) {
    has('the paid-arrival bypass', guard, marker)
  }
}

const bypass = (() => {
  const found = page.match(/\/\[\?&\]\(([^)]*)\)=\/\.test\(location\.search\)/)
  return found ? new RegExp(`[?&](${found[1]})=`) : null
})()
if (!bypass) {
  fail('the built head no longer tests the address for the parameters an ad click carries')
} else {
  is(
    'the bypass on an ad click that carries no gclid',
    bypass.test('?gad_source=5&gad_campaignid=24232381850'),
    true
  )
  is(
    'the bypass on an arrival nobody paid for',
    bypass.test('?utm_source=newsletter&utm_medium=email'),
    false
  )
  is('the bypass on a bare address', bypass.test(''), false)
}

for (const field of ADS_FIELDS.slice(1)) {
  const sendTo = studio[field]
  if (typeof sendTo !== 'string' || !sendTo.includes('/')) {
    fail(`${field}: ${JSON.stringify(sendTo)} is not an "<account>/<label>" pair`)
    continue
  }
  const [account, label] = sendTo.split('/')
  is(`${field} account`, account, studio.adsId)
  is(`${field} label`, label.length > 0, true)
}

// Two separate actions, or leads and calls land in one column.
const labels = new Set(ADS_FIELDS.slice(1).map(field => studio[field]))
is('distinct actions', labels.size, 2)

for (const form of ['contact', 'start', 'tools']) {
  is(`the ${form} form`, typeof adsSendTo(form, studio), 'string')
  is(`the ${form} form on a site with no account`, adsSendTo(form, subsidiary), null)
}

for (const field of ADS_FIELDS) {
  is(`${field} on ${subsidiary.key}`, subsidiary[field], null)
}
is(`ad tracking on ${subsidiary.key}`, subsidiary.adTracking, false)
is(
  'the ad account in the second site head',
  withSiteHead(TEMPLATE, subsidiary).includes('AW-'),
  false
)

let refused = false
try {
  withSiteHead(TEMPLATE, { ...studio, adsId: null })
} catch {
  refused = true
}
if (!refused)
  fail('the head plugin accepted a site that publishes the tag block with no ad account')

const LAYOUT = readFileSync(
  new URL('../../../components/chrome/Layout.jsx', import.meta.url),
  'utf8'
)
has('the tap listener', LAYOUT, 'counted(window.location.pathname)')

for (const where of [
  '/console',
  '/console/project',
  '/console/onboarding',
  '/console/status',
  '/login',
]) {
  is(`a tap on ${where}`, counted(where), false)
}
for (const where of ['/contact', '/start', '/']) {
  is(`a tap on ${where}`, counted(where), true)
}

for (const phrase of [
  'Google Ads conversion tracking',
  'one-way fingerprints',
  'never reach Google',
]) {
  has('the privacy policy', PRIVACY, phrase)
}

await finish()

console.log(
  `ads tag: ${studio.adsId} is configured on the built head beside ${studio.gaId}, ` +
    'two distinct actions each name it, a paid arrival fetches the tag rather than ' +
    `waiting for it, ${subsidiary.key} carries none of it, and the policy discloses it`
)
