/**
 * Proves that an enquiry can be traced back to the message that produced it,
 * at every step where the trail can be dropped without anything failing.
 *
 * Every failure this guards against is silent. A campaign that stops being
 * held still lets the form send. A conversion fired on the submit rather than
 * on the answer still shows a number in the property, just a wrong one. A tag
 * dropped on the way to the database leaves a lead filed as having come from
 * nowhere, which reads exactly like a lead that did. None of it surfaces until
 * somebody decides where to spend the next four hundred sends on figures that
 * were never right.
 *
 * The reconcile is driven through `work` with an empty mailbox rather than by
 * reaching for the pass directly. A quiet pass is where the site readings are
 * easiest to lose, because nothing else in one touches them.
 *
 *   npm run check:lead-attribution
 */

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

import {
  CAMPAIGN_FIELDS,
  LOOKBACK_MS,
  campaignHeld,
  campaignIn,
  rememberCampaign,
} from '../src/app/data/campaign.js'
import { LEAD_EVENT, recordLead } from '../src/app/data/conversion.js'
import { campaignFrom, describeCampaign, recordAttribution } from '../api/contact.js'
import { campaignUrl } from '../src/app/utils/emailTemplate.js'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

// Nothing here may reach the network. An unstubbed path would otherwise sit on
// a real request until it timed out and pass for the wrong reason.
const OFFLINE = () => {
  throw new Error('a check reached the network')
}
globalThis.fetch = OFFLINE

const TOKEN = '5f3a1c9e-2b44-4a0d-9f11-8c2b7de6a301'
const OTHER_TOKEN = '9b70c412-6d18-4e3f-8a05-1c4de92f77b1'
const UNSUB = '11111111-1111-4111-8111-111111111111'

const OUTREACH_SEARCH = `?utm_source=outreach&utm_medium=email&utm_campaign=cold&utm_content=${TOKEN}`

const cases = []
function check(name, run) {
  cases.push([name, run])
}

function same(got, want, what) {
  if (got !== want) throw new Error(`${what}: expected ${want}, got ${got}`)
}

/** A store that answers like `localStorage` and can be made to refuse. */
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

/**
 * A query builder shaped like the driver's, answering whatever the case says
 * and keeping every write that passed through it.
 */
function fakeDb(answer) {
  const writes = []
  const from = table => {
    const state = { table, op: 'select', values: null, args: [] }
    const step = name =>
      function step(...args) {
        state.args.push([name, ...args])
        return chain
      }
    const chain = {
      select: step('select'),
      eq: step('eq'),
      in: step('in'),
      not: step('not'),
      order: step('order'),
      limit: step('limit'),
      insert(values) {
        state.op = 'insert'
        state.values = values
        return chain
      },
      update(values) {
        state.op = 'update'
        state.values = values
        return chain
      },
      then(resolve, reject) {
        if (state.op !== 'select') writes.push(state)
        return Promise.resolve(answer(state)).then(resolve, reject)
      },
    }
    return chain
  }
  return { db: { from }, writes }
}

// -- What the page holds on to -----------------------------------------------

check('a tagged arrival is remembered', () => {
  const held = store()
  rememberCampaign(OUTREACH_SEARCH, { store: held, now: 1000 })
  const found = campaignHeld({ store: held, now: 2000 })
  same(found.utm_source, 'outreach', 'source')
  same(found.utm_medium, 'email', 'medium')
  same(found.utm_campaign, 'cold', 'campaign')
  same(found.utm_content, TOKEN, 'content')
})

check('an untagged page leaves the campaign where it is', () => {
  const held = store()
  rememberCampaign(OUTREACH_SEARCH, { store: held, now: 1000 })
  // Every page after the first is untagged, so clearing on one would lose the
  // campaign one navigation after it arrived.
  rememberCampaign('', { store: held, now: 2000 })
  rememberCampaign('?page=2', { store: held, now: 3000 })
  same(campaignHeld({ store: held, now: 4000 })?.utm_content, TOKEN, 'content')
})

check('the newest tagged arrival replaces the one before it', () => {
  const held = store()
  rememberCampaign(OUTREACH_SEARCH, { store: held, now: 1000 })
  rememberCampaign(`?utm_source=outreach&utm_content=${OTHER_TOKEN}`, { store: held, now: 2000 })
  // A prospect sent two messages who clicked the second is answering the
  // second; crediting the first would put the count on the wrong opener.
  same(campaignHeld({ store: held, now: 3000 })?.utm_content, OTHER_TOKEN, 'content')
})

check('a campaign older than the lookback is not credited', () => {
  const held = store()
  rememberCampaign(OUTREACH_SEARCH, { store: held, now: 0 })
  same(campaignHeld({ store: held, now: LOOKBACK_MS - 1 })?.utm_content, TOKEN, 'inside')
  same(campaignHeld({ store: held, now: LOOKBACK_MS + 1 }), null, 'outside')
})

check('a clock that ran backwards is not read as a fresh arrival', () => {
  const held = store()
  rememberCampaign(OUTREACH_SEARCH, { store: held, now: 10_000 })
  same(campaignHeld({ store: held, now: 5_000 }), null, 'held')
})

check('a store that refuses costs the visit its campaign and nothing else', () => {
  const refusing = store({ refuse: true })
  same(rememberCampaign(OUTREACH_SEARCH, { store: refusing, now: 1000 }), null, 'written')
  same(campaignHeld({ store: refusing, now: 1000 }), null, 'held')
  same(rememberCampaign(OUTREACH_SEARCH, { store: null }), null, 'with no store at all')
  same(campaignHeld({ store: null }), null, 'read with no store at all')
})

check('a tag longer than its limit is cut, and its line breaks come out', () => {
  const long = 'a'.repeat(400)
  same(campaignIn(`?utm_source=news&utm_campaign=${long}`).utm_campaign.length, 200, 'length')
  same(campaignIn('?utm_source=one%0Atwo').utm_source, 'one two', 'source')
})

check('a medium with no source is not a campaign', () => {
  same(campaignIn('?utm_medium=email&utm_campaign=cold'), null, 'campaign')
  same(campaignIn(''), null, 'from nothing')
  same(campaignIn('?utm_source=%20%20'), null, 'from blank')
})

check('a stored value that is not a campaign is not read as one', () => {
  const held = store()
  held.setItem('tu_campaign', 'not json')
  same(campaignHeld({ store: held, now: 1 }), null, 'from broken json')
  held.setItem('tu_campaign', JSON.stringify({ utm_source: 'outreach' }))
  same(campaignHeld({ store: held, now: 1 }), null, 'with no stamp')
})

// -- What Google is told ------------------------------------------------------

check('the lead event carries the held campaign', () => {
  const fired = []
  const params = recordLead('start', {
    held: campaignIn(OUTREACH_SEARCH),
    tag: (...args) => fired.push(args),
  })
  same(fired.length, 1, 'events')
  same(fired[0][0], 'event', 'call kind')
  same(fired[0][1], LEAD_EVENT, 'event name')
  same(fired[0][2].form, 'start', 'form')
  same(fired[0][2].campaign_source, 'outreach', 'source')
  same(fired[0][2].campaign_content, TOKEN, 'content')
  same(params.campaign_name, 'cold', 'campaign name')
})

check('an untagged visitor still reports the lead', () => {
  const fired = []
  recordLead('contact', { held: null, tag: (...args) => fired.push(args) })
  same(fired.length, 1, 'events')
  same(fired[0][2].campaign_source, '', 'source')
})

check('a page where the tag never loaded reports nothing and does not raise', () => {
  same(recordLead('contact', { held: null, tag: undefined }), null, 'reported')
})

// -- What the endpoint is sent ------------------------------------------------

check('a delivered enquiry reports one conversion and carries its campaign', async () => {
  const sent = []
  const fired = []
  globalThis.localStorage = store()
  globalThis.location = { pathname: '/start', search: OUTREACH_SEARCH }
  globalThis.gtag = (...args) => fired.push(args)
  rememberCampaign(OUTREACH_SEARCH, { store: globalThis.localStorage })
  globalThis.fetch = async (url, init) => {
    sent.push({ url, body: JSON.parse(init.body) })
    return { ok: true }
  }
  try {
    const { submitEnquiry } = await import('../src/app/data/sendEnquiry.js')
    await submitEnquiry({ form: 'start', name: 'Ada', email: 'a@b.com', message: 'hello there' })
    same(sent.length, 1, 'requests')
    same(sent[0].url, '/api/contact', 'endpoint')
    same(sent[0].body.form, 'start', 'form')
    same(sent[0].body.path, '/start', 'path')
    same(sent[0].body.campaign.utm_content, TOKEN, 'content')
    same(fired.length, 1, 'conversions')
    same(fired[0][1], LEAD_EVENT, 'event name')
  } finally {
    globalThis.fetch = OFFLINE
  }
})

check('a refused enquiry reports no conversion', async () => {
  const fired = []
  globalThis.gtag = (...args) => fired.push(args)
  globalThis.fetch = async () => ({ ok: false, json: async () => ({ error: 'no' }) })
  try {
    const { submitEnquiry } = await import('../src/app/data/sendEnquiry.js')
    let raised = null
    try {
      await submitEnquiry({ form: 'contact', name: 'Ada', email: 'a@b.com', message: 'hello' })
    } catch (cause) {
      raised = cause
    }
    same(Boolean(raised), true, 'the caller was told')
    // A form refused for a missing field is not a lead, and counting the
    // attempt would put a conversion against every mistyped address.
    same(fired.length, 0, 'conversions')
  } finally {
    globalThis.fetch = OFFLINE
    delete globalThis.gtag
  }
})

// -- What the endpoint keeps --------------------------------------------------

check('an outreach tag that is not a message token is dropped', () => {
  // The column is joined against outreach_messages and read in a log, so it
  // takes the shape a message token has and nothing else.
  const found = campaignFrom({ utm_source: 'outreach', utm_content: 'owner@example.com' })
  same(found.utm_source, 'outreach', 'source')
  same(found.utm_content, '', 'content')
  same(
    campaignFrom({ utm_source: 'outreach', utm_content: TOKEN }).utm_content,
    TOKEN,
    'a real one'
  )
})

check('a tag under another source is kept as it stands', () => {
  same(
    campaignFrom({ utm_source: 'newsletter', utm_content: 'week-12-header' }).utm_content,
    'week-12-header',
    'content'
  )
})

check('a body with no source files no campaign', () => {
  same(campaignFrom({ utm_medium: 'email' }), null, 'campaign')
  same(campaignFrom(null), null, 'from nothing')
  same(campaignFrom('outreach'), null, 'from a string')
})

check('the inbox line names where a lead came from', () => {
  same(describeCampaign(null), 'Direct', 'with no campaign')
  const campaign = campaignFrom({
    utm_source: 'outreach',
    utm_medium: 'email',
    utm_campaign: 'cold',
    utm_content: TOKEN,
  })
  same(describeCampaign(campaign), `outreach / email / cold - tag ${TOKEN}`, 'with one')
})

check('a delivered enquiry is filed with its campaign and nothing about the sender', async () => {
  const { db, writes } = fakeDb(() => ({ error: null }))
  const filed = await recordAttribution(
    {
      form: 'contact',
      path: '/contact',
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      message: 'hello there',
      campaign: campaignFrom({ utm_source: 'outreach', utm_content: TOKEN }),
    },
    db
  )
  same(filed, true, 'filed')
  same(writes.length, 1, 'writes')
  same(writes[0].table, 'enquiry_attribution', 'table')
  same(writes[0].values.utm_content, TOKEN, 'content')
  same(writes[0].values.form, 'contact', 'form')
  // The row answers which message produced an enquiry and cannot answer who
  // sent it, so a leak of the table names nobody.
  const allowed = new Set(['form', 'path', ...CAMPAIGN_FIELDS])
  same(
    Object.keys(writes[0].values)
      .filter(key => !allowed.has(key))
      .join(', '),
    '',
    'fields filed beyond the campaign and the form'
  )
})

check('a deployment with no database key files nothing and raises nothing', async () => {
  same(await recordAttribution({ form: 'contact', campaign: null }, null), false, 'filed')
})

check('a refused write is read rather than ignored', async () => {
  const said = []
  const spoke = console.error
  console.error = (...args) => said.push(args.join(' '))
  try {
    const { db } = fakeDb(() => ({ error: { message: 'permission denied' } }))
    // The enquiry is already in the inbox by this point, so a refusal costs a
    // figure rather than a lead and is logged rather than raised.
    same(await recordAttribution({ form: 'contact', campaign: null }, db), false, 'filed')
    same(said.length, 1, 'lines logged')
    same(said[0].includes('permission denied'), true, `the reason survives: ${said[0]}`)
  } finally {
    console.error = spoke
  }
})

// -- What the console can answer ----------------------------------------------

/** One watch pass over a mailbox with nothing in it. */
async function reconcile(rows, message = {}) {
  const held = { id: 'm1', track_token: TOKEN, clicked_at: null, enquired_at: null, ...message }
  const { db, writes } = fakeDb(state => {
    if (state.table === 'outreach_messages' && state.op === 'select') {
      return { data: [held], error: null }
    }
    if (state.table === 'analytics_events') return { data: [], error: null }
    if (state.table === 'enquiry_attribution') return { data: rows, error: null }
    return { error: null }
  })
  process.env.OUTREACH_SMTP_USER = 'sender@example.com'
  process.env.OUTREACH_SMTP_PASSWORD = 'secret'
  const { work } = await import('../api/outreach/watch.js')
  const counts = { examined: 0, changed: 0 }
  const result = await work({ db, counts, read: async () => [] })
  return { result, writes, counts }
}

check('an enquiry on a message token marks the message', async () => {
  const { result, writes } = await reconcile([
    { utm_content: TOKEN, created_at: '2026-08-29T10:00:00.000Z' },
  ])
  same(result.enquiries, 1, 'enquiries')
  const written = writes.find(row => row.table === 'outreach_messages')
  same(written.values.enquired_at, '2026-08-29T10:00:00.000Z', 'enquired_at')
  same(written.values.enquiry_count, 1, 'count')
  same(written.args.at(-1)[1], 'id', 'the update is keyed on the message')
})

check('the first enquiry is kept and the count is what was seen', async () => {
  const { writes } = await reconcile(
    [
      { utm_content: TOKEN, created_at: '2026-08-29T12:00:00.000Z' },
      { utm_content: TOKEN, created_at: '2026-08-28T09:00:00.000Z' },
      { utm_content: TOKEN, created_at: '2026-08-29T18:00:00.000Z' },
    ],
    { enquired_at: '2026-08-27T08:00:00.000Z' }
  )
  const written = writes.find(row => row.table === 'outreach_messages')
  same(written.values.enquired_at, '2026-08-27T08:00:00.000Z', 'the first is held')
  same(written.values.last_enquiry_at, '2026-08-29T18:00:00.000Z', 'the last moves')
  same(written.values.enquiry_count, 3, 'count')
})

check('an enquiry against another message is not credited to this one', async () => {
  const { result, writes } = await reconcile([
    { utm_content: OTHER_TOKEN, created_at: '2026-08-29T10:00:00.000Z' },
  ])
  same(result.enquiries, 0, 'enquiries')
  same(writes.filter(row => row.table === 'outreach_messages').length, 0, 'messages written')
})

check('a quiet mailbox still reads what the site saw', async () => {
  // The site readings do not depend on the mailbox, so a pass that finds no
  // mail still takes them. Without that, a message clicked on a day nobody
  // replied stays unread until somebody happens to write in.
  const { result, counts } = await reconcile([
    { utm_content: TOKEN, created_at: '2026-08-29T10:00:00.000Z' },
  ])
  same(result.read, 0, 'messages read')
  same(result.enquiries, 1, 'enquiries')
  same(counts.changed, 1, 'changed')
})

// -- What must not have moved -------------------------------------------------

check('the outreach link still carries all four tags', async () => {
  process.env.OUTREACH_POSTAL_ADDRESS = '1 Example St, Baytown TX 77520'
  const { compose } = await import('../api/outreach/send.js')
  const prospect = {
    id: 'p1',
    name: 'Bayou Roofing',
    town: 'Baytown',
    trade: 'roofing',
    website: 'https://example.com',
    site_kind: 'own',
    audit_score: 41,
    email: 'owner@example.com',
    unsub_token: UNSUB,
  }
  const { text, html } = compose(prospect, null, TOKEN)
  const link = text.split('\n').find(row => row.includes('/start?'))
  for (const tag of ['utm_source=outreach', 'utm_medium=email', 'utm_campaign=cold']) {
    same(link.includes(tag), true, `the text half carries ${tag}`)
  }
  same(link.includes(`utm_content=${TOKEN}`), true, 'the text half carries the message token')
  same(html.includes(`utm_content=${TOKEN}`), true, 'the laid-out half carries the message token')
  // The unsubscribe link acts on a row and the attribution tag lands in a log
  // and an analytics property, so the two are never the same value.
  same(html.includes(`utm_content=${UNSUB}`), false, 'the tag is not the unsubscribe credential')
})

check('a newsletter link is still tagged, and one already tagged is left alone', () => {
  const site = 'https://www.taylorurl.com'
  const tagged = campaignUrl(`${site}/blog`, 'week-12', site)
  same(tagged.includes('utm_source=newsletter'), true, 'source')
  same(tagged.includes('utm_campaign=week-12'), true, 'campaign')
  const already = `${site}/blog?utm_source=outreach`
  same(campaignUrl(already, 'week-12', site), already, 'a link that was already tagged')
  const away = 'https://elsewhere.example/x'
  same(campaignUrl(away, 'week-12', site), away, 'another host')
})

check('every enquiry form names itself', () => {
  // A third form added without a name would be counted as the contact page,
  // which is worse than not being counted at all.
  const views = ['src/app/views/Contact.jsx', 'src/app/views/tools/ToolEnquiry.jsx']
  let found = 0
  for (const path of views) {
    const source = readFileSync(join(ROOT, path), 'utf8')
    for (const at of source.matchAll(/submitEnquiry\(/g)) {
      found += 1
      const call = source.slice(at.index, at.index + 260)
      same(/\bform:\s*'(contact|start|tools)'/.test(call), true, `${path} names its form`)
    }
  }
  same(found, views.length, 'call sites')
})

const failures = []
for (const [name, run] of cases) {
  try {
    await run()
  } catch (cause) {
    failures.push(`${name}: ${cause.message}`)
  }
}

if (failures.length) {
  for (const line of failures) console.error(line)
  console.error(`lead attribution: ${failures.length} of ${cases.length} cases failed`)
  process.exit(1)
}

console.log(
  `lead attribution: all ${cases.length} cases pass - the campaign is held for ` +
    `${LOOKBACK_MS / 86_400_000} days, every form reports ${LEAD_EVENT}, and an enquiry ` +
    'reaches the message that produced it'
)
