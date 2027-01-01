import { LOOKBACK_MS, campaignHeld, campaignIn, rememberCampaign } from '../CampaignService.js'
import { LEAD_EVENT, PIXEL_LEAD_EVENT, claimLead } from '../ConversionService.js'
import { cases, check, finish, same } from '../../../../scripts/harness/CheckRunnerService.js'
import {
  REFERRER,
  TAGGED_SEARCH,
  TOKEN,
} from '../../../../scripts/leads/ArrivalFixtureConstants.js'

// No network: an unstubbed call would wait for a timeout and pass falsely.
const OFFLINE = () => {
  throw new Error('a check reached the network')
}
globalThis.fetch = OFFLINE

const OTHER_TOKEN = '9b70c412-6d18-4e3f-8a05-1c4de92f77b1'

function store({ refuse = false } = {}) {
  const held = new Map()
  return {
    getItem: key => (held.has(key) ? held.get(key) : null),
    setItem(key, value) {
      if (refuse) throw new Error('the store is full')
      held.set(key, value)
    },
  }
}

check('a tagged arrival is remembered', () => {
  const held = store()
  rememberCampaign(TAGGED_SEARCH, { store: held, now: 1000 })
  const found = campaignHeld({ store: held, now: 2000 })
  same(found.utm_source, 'newsletter', 'source')
  same(found.utm_medium, 'email', 'medium')
  same(found.utm_campaign, 'week-12', 'campaign')
  same(found.utm_content, TOKEN, 'content')
})

check('an untagged page leaves the campaign where it is', () => {
  const held = store()
  rememberCampaign(TAGGED_SEARCH, { store: held, now: 1000 })
  rememberCampaign('', { store: held, now: 2000 })
  rememberCampaign('?page=2', { store: held, now: 3000 })
  same(campaignHeld({ store: held, now: 4000 })?.utm_content, TOKEN, 'content')
})

check('the newest tagged arrival replaces the one before it', () => {
  const held = store()
  rememberCampaign(TAGGED_SEARCH, { store: held, now: 1000 })
  rememberCampaign(`?utm_source=newsletter&utm_content=${OTHER_TOKEN}`, { store: held, now: 2000 })
  // The newest tagged arrival wins.
  same(campaignHeld({ store: held, now: 3000 })?.utm_content, OTHER_TOKEN, 'content')
})

check('a campaign older than the lookback is not credited', () => {
  const held = store()
  rememberCampaign(TAGGED_SEARCH, { store: held, now: 0 })
  same(campaignHeld({ store: held, now: LOOKBACK_MS - 1 })?.utm_content, TOKEN, 'inside')
  same(campaignHeld({ store: held, now: LOOKBACK_MS + 1 }), null, 'outside')
})

check('a clock that ran backwards is not read as a fresh arrival', () => {
  const held = store()
  rememberCampaign(TAGGED_SEARCH, { store: held, now: 10_000 })
  same(campaignHeld({ store: held, now: 5_000 }), null, 'held')
})

check('a store that refuses costs the visit its campaign and nothing else', () => {
  const refusing = store({ refuse: true })
  same(rememberCampaign(TAGGED_SEARCH, { store: refusing, now: 1000 }), null, 'written')
  same(campaignHeld({ store: refusing, now: 1000 }), null, 'held')
  same(rememberCampaign(TAGGED_SEARCH, { store: null }), null, 'with no store at all')
  same(campaignHeld({ store: null }), null, 'read with no store at all')
})

check('a tag longer than its limit is cut, and its line breaks come out', () => {
  const long = 'a'.repeat(400)
  same(campaignIn(`?utm_source=news&utm_campaign=${long}`).utm_campaign.length, 200, 'length')
  same(campaignIn('?utm_source=one%0Atwo').utm_source, 'one two', 'source')
})

check('a medium with no source is not a campaign', () => {
  same(campaignIn('?utm_medium=email&utm_campaign=week-12'), null, 'campaign')
  same(campaignIn(''), null, 'from nothing')
  same(campaignIn('?utm_source=%20%20'), null, 'from blank')
})

check('a stored value that is not a campaign is not read as one', () => {
  const held = store()
  held.setItem('tu_campaign', 'not json')
  same(campaignHeld({ store: held, now: 1 }), null, 'from broken json')
  held.setItem('tu_campaign', JSON.stringify({ utm_source: 'newsletter' }))
  same(campaignHeld({ store: held, now: 1 }), null, 'with no stamp')
})

await import('./CampaignService.Conversions.test.js')

check('a delivered enquiry reports one conversion and carries its campaign', async () => {
  const sent = []
  const fired = []
  const pixeled = []
  globalThis.localStorage = store()
  globalThis.location = { pathname: '/start', search: TAGGED_SEARCH }
  globalThis.gtag = (...args) => fired.push(args)
  globalThis.fbq = (...args) => pixeled.push(args)
  rememberCampaign(TAGGED_SEARCH, { store: globalThis.localStorage })
  globalThis.fetch = async (url, init) => {
    sent.push({ url, body: JSON.parse(init.body) })
    return { ok: true }
  }
  try {
    const { submitEnquiry } = await import('../EnquiryService.js')
    await submitEnquiry({ form: 'start', name: 'Ada', email: 'a@b.com', message: 'hello there' })
    same(sent.length, 1, 'requests')
    same(sent[0].url, '/api/contact', 'endpoint')
    same(sent[0].body.form, 'start', 'form')
    same(sent[0].body.path, '/start', 'path')
    same(sent[0].body.campaign.utm_content, TOKEN, 'content')
    same(fired[0][1], LEAD_EVENT, 'event name')
    same(pixeled.length, 1, 'pixel conversions')
    same(pixeled[0][1], PIXEL_LEAD_EVENT, 'pixel event name')
  } finally {
    globalThis.fetch = OFFLINE
  }
})

check('the enquiry hands over who wrote in', async () => {
  // Missing `person` breaks nothing visible, only Ads matching; only this catches it.
  for (const [form, sent, expected] of [
    [
      'contact',
      { name: 'Ada Lovelace', email: 'ada@example.com', phone: '936-391-1956' },
      { email: 'ada@example.com', phone_number: '+19363911956', last_name: 'Lovelace' },
    ],
    // Phone is optional on most forms; none is made up.
    [
      'start',
      { name: 'Ada Lovelace', email: 'ada@example.com' },
      { email: 'ada@example.com', phone_number: undefined, last_name: 'Lovelace' },
    ],
  ]) {
    const fired = []
    globalThis.localStorage = store()
    globalThis.location = { pathname: '/contact', search: '', host: 'www.taylorurl.com' }
    globalThis.document = { referrer: '' }
    globalThis.gtag = (...args) => fired.push(args)
    globalThis.fetch = async () => ({ ok: true })
    try {
      const { submitEnquiry } = await import('../EnquiryService.js')
      await submitEnquiry({ form, message: 'hello there', ...sent })
      const set = fired.find(call => call[0] === 'set' && call[1] === 'user_data')
      same(Boolean(set), true, `${form} identity`)
      same(set?.[2].email, expected.email, `${form} email`)
      same(set?.[2].phone_number, expected.phone_number, `${form} phone`)
      same(set?.[2].address?.last_name, expected.last_name, `${form} surname`)
    } finally {
      globalThis.fetch = OFFLINE
    }
  }
})

check('an untagged enquiry carries the page it came in from', async () => {
  const sent = []
  globalThis.localStorage = store()
  globalThis.location = { pathname: '/contact', search: '', host: 'www.taylorurl.com' }
  globalThis.document = { referrer: REFERRER }
  globalThis.fetch = async (url, init) => {
    sent.push(JSON.parse(init.body))
    return { ok: true }
  }
  try {
    const { submitEnquiry } = await import('../EnquiryService.js')
    await submitEnquiry({ form: 'contact', name: 'Ada', email: 'a@b.com', message: 'hello there' })
    same(sent[0].campaign, null, 'campaign')
    same(sent[0].referrer, REFERRER, 'referrer')

    // A same-site referrer is not a source.
    globalThis.document = { referrer: 'https://www.taylorurl.com/portfolio' }
    await submitEnquiry({ form: 'contact', name: 'Ada', email: 'a@b.com', message: 'hello there' })
    same(sent[1].referrer, '', 'from this site')

    globalThis.document = { referrer: '' }
    await submitEnquiry({ form: 'contact', name: 'Ada', email: 'a@b.com', message: 'hello there' })
    same(sent[2].referrer, '', 'from nowhere')
  } finally {
    globalThis.fetch = OFFLINE
    delete globalThis.document
  }
})

check('a refused enquiry reports no conversion', async () => {
  const fired = []
  const pixeled = []
  globalThis.gtag = (...args) => fired.push(args)
  globalThis.fbq = (...args) => pixeled.push(args)
  globalThis.fetch = async () => ({ ok: false, json: async () => ({ error: 'no' }) })
  try {
    const { submitEnquiry } = await import('../EnquiryService.js')
    let raised = null
    try {
      await submitEnquiry({ form: 'contact', name: 'Ada', email: 'a@b.com', message: 'hello' })
    } catch (cause) {
      raised = cause
    }
    same(Boolean(raised), true, 'the caller was told')
    // A refused form is not a lead.
    same(fired.length, 0, 'conversions')
    same(pixeled.length, 0, 'pixel conversions')
  } finally {
    globalThis.fetch = OFFLINE
    delete globalThis.gtag
    delete globalThis.fbq
  }
})

await import('./CampaignService.Enquiry.test.js')

check('one visitor sending the same form twice is one lead', () => {
  // A retried send is one conversion.
  const held = store()
  const seen = new Set()
  const claims = []
  for (let attempt = 0; attempt < 5; attempt += 1) {
    claims.push(claimLead('start', 'owner@example.com', { store: held, here: seen }))
  }
  same(claims.filter(Boolean).length, 1, 'claims across five sends')
})

check('a different form under the same address still counts', () => {
  // Two different forms are two conversions.
  const held = store()
  const seen = new Set()
  same(claimLead('start', 'owner@example.com', { store: held, here: seen }), true, 'the start page')
  same(claimLead('contact', 'owner@example.com', { store: held, here: seen }), true, 'contact page')
})

check('an address is claimed case-insensitively and without its padding', () => {
  const held = store()
  const seen = new Set()
  same(claimLead('start', 'Owner@Example.com ', { store: held, here: seen }), true, 'as typed')
  same(claimLead('start', 'owner@example.com', { store: held, here: seen }), false, 'as stored')
})

check('a browser refusing its session store still reports once', () => {
  // Safari with cookies blocked throws on write; memory covers the visit.
  const refusing = store({ refuse: true })
  const seen = new Set()
  same(claimLead('start', 'owner@example.com', { store: refusing, here: seen }), true, 'first')
  same(claimLead('start', 'owner@example.com', { store: refusing, here: seen }), false, 'second')
})

check('an empty address claims nothing', () => {
  const held = store()
  const seen = new Set()
  same(claimLead('start', '', { store: held, here: seen }), false, 'blank')
  same(claimLead('start', '   ', { store: held, here: seen }), false, 'spaces')
})

await import('./CampaignService.Filing.test.js')

await finish()

console.log(
  `lead attribution: all ${cases.length} cases pass - the campaign is held for ` +
    `${LOOKBACK_MS / 86_400_000} days, every form reports ${LEAD_EVENT} and one action in ` +
    'the ad account, and an enquiry reaches the message that produced it'
)
