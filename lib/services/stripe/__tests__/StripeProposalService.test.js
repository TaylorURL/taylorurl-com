// The pay page is public, so every price must come from the saved profile and the request
// may only pick its own add-ons. Figures match a printed sheet. Run: npm run check:proposal-pay

import { cases, check, finish, ok, same } from '../../../../scripts/harness/CheckRunnerService.js'
import {
  ADDONS,
  ADS,
  ITEMS,
  KEY,
  answer,
  profile,
} from '../../../../scripts/stripe/ProposalFixtureUtility.js'

process.env.STRIPE_SECRET_KEY = 'sk_test_not_a_real_key'
process.env.SITE_URL = 'https://www.taylorurl.com'
process.env.SUPABASE_URL = 'https://project.supabase.test'
process.env.SUPABASE_SERVICE_ROLE_KEY = 'service_role_not_a_real_key'
process.env.SUPABASE_ANON_KEY = 'anon_not_a_real_key'

const { agencyTotals, centsOf, checkoutPlan, lineOf, linesOf, picked, savingsOf, totals } =
  await import('../../../../src/utils/checkout/ProposalUtility.js')
const { default: payHandler, proposalFields, stateOf } = await import('../../../../api/proposal.js')
const { productId } = await import('../StripeCatalogueService.js')
const { claimHolds, mintClaim } = await import('../../../utils/stripe/ClaimUtility.js')

const items = linesOf(ITEMS)
const addons = linesOf(ADDONS)

check('a price is whole cents or it is refused', () => {
  same(centsOf(2500), 250000, 'the site')
  same(centsOf(12.5), 1250, 'a price with cents')
  same(centsOf(0), 0, 'no charge')
  for (const bad of [-1, 0.001, '25', Number.NaN, Infinity, 50000.01, null, undefined]) {
    same(centsOf(bad), null, `a price of ${String(bad)}`)
  }
})

check('one line that will not read refuses the whole list', () => {
  same(linesOf([...ITEMS, { name: 'Logo', price: '500' }]), null, 'a price as a string')
  same(linesOf([...ITEMS, { name: 'Logo', price: 500, per: 'weekly' }]), null, 'an unknown per')
  same(linesOf('not a list'), null, 'not a list')
})

/** The stored proposal with agency comparison prices. */
const ESTIMATED = [
  { name: 'Website Design', price: 2500, per: 'once', agency: 5000 },
  {
    name: 'Monthly Fee',
    price: 250,
    per: 'month',
    extra: 'Hosting, domain and maintenance',
    agency: 300,
  },
]
const AI = {
  name: 'AI Integration',
  price: 100,
  per: 'month',
  extra: 'Not counting AI usage',
  agency: 150,
  agency_setup: 4000,
}

check('an agency estimate reads with its line, and one that will not read refuses it', () => {
  const ai = lineOf(AI)
  same(ai.agency, 15000, 'the agency’s month, in cents')
  same(ai.agencySetup, 400000, 'the agency’s setup, in cents')
  same(ai.cents, 10000, 'the price itself is untouched')
  const old = lineOf(ITEMS[0])
  same(old.agency, null, 'a line saved before estimates reads with none')
  same(old.agencySetup, 0, 'and no setup')
  same(lineOf({ ...AI, agency: '150' }), null, 'an estimate as a string')
  same(lineOf({ ...AI, agency: -1 }), null, 'a negative estimate')
  same(lineOf({ ...AI, agency: undefined }), null, 'a setup with no estimate beside it')
})

check('the agency totals count the setup once and leave out no line', () => {
  const rows = agencyTotals(linesOf(ESTIMATED))
  same(rows[0][0], 'First year', 'totalled like the sheet')
  same(rows[0][1], 860000, 'first year, as printed: $8,600')
  same(rows[1][1], 360000, 'each year after, as printed: $3,600')
  const withAi = agencyTotals(linesOf([...ESTIMATED, AI]))
  same(withAi[0][1], 860000 + 400000 + 180000, 'the setup and twelve months of AI')
  same(withAi[1][1], 360000 + 180000, 'the setup is not paid again')
  same(agencyTotals(linesOf([...ESTIMATED, ITEMS[1]])), null, 'a line with no estimate')
  same(agencyTotals([]), null, 'no lines')
})

check('the saving is the agency’s figure less the sheet’s, the way the paper prints it', () => {
  const saved = savingsOf(linesOf(ESTIMATED))
  same(saved.first, 310000, 'the first year, as printed: $3,100')
  same(saved.after, 60000, 'each year after, as printed: $600')
  const withAi = savingsOf(linesOf([...ESTIMATED, AI]))
  same(withAi.first, 310000 + 400000 + 180000 - 120000, 'the setup and a year of AI, less mine')
  same(withAi.after, 60000 + 180000 - 120000, 'a year of AI less mine')
  same(savingsOf(linesOf([...ESTIMATED, ITEMS[1]])), null, 'a line with no estimate says nothing')
})

check('an agency estimate is shown and never charged', async () => {
  const row = profile({ items: ESTIMATED, addons: [AI] })
  const read = await run({ method: 'GET', query: { p: KEY } }, { row })
  same(read.sent.body.items[0].agency, 500000, 'the page is sent the estimate')
  same(read.sent.body.addons[0].agencySetup, 400000, 'and the setup')
  const { sent, stripe } = await run(
    { method: 'POST', body: { p: KEY, addons: ['AI Integration'] } },
    { row }
  )
  same(sent.status, 200, 'a checkout opens')
  const body = new URLSearchParams(stripe.find(call => call.url.includes('checkout')).body)
  const charged = []
  for (let at = 0; body.has(`line_items[${at}][quantity]`); at += 1) {
    charged.push(body.get(`line_items[${at}][price_data][unit_amount]`))
  }
  same(charged.join(' '), '250000 25000 10000', 'the site, the fee and AI, at the sheet’s prices')
})

check('the page totals the sheet the way the paper does', () => {
  const sums = totals(items)
  same(sums.today, 275000, 'due today: the site and the first month')
  same(sums.rows[0][0], 'First year', 'the first total')
  same(sums.rows[0][1], 550000, 'first year, as printed: $5,500')
  same(sums.rows[1][1], 300000, 'each year after, as printed: $3,000')
})

check('a ticked add-on moves the totals by its own price', () => {
  const sums = totals([...items, addons[0], addons[2]])
  same(sums.today, 275000 + 100000 + 2500, 'the first quarter of ads and a month of outreach')
  same(sums.rows[0][1], 550000 + 400000 + 30000, 'four quarters and twelve months on the year')
})

check('only the add-ons the sheet offered can be chosen', () => {
  same(picked(addons, undefined).lines.length, 0, 'nothing ticked')
  same(picked(addons, ['Cold Outreach']).lines[0].cents, 2500, 'the price on the profile')
  ok(picked(addons, ['Free Website']).error, 'a name the sheet never offered')
  ok(picked(addons, ['Cold Outreach', 'Cold Outreach']).error, 'one add-on twice')
  ok(picked(addons, [{ name: 'Cold Outreach', price: 0 }]).error, 'an add-on with its own price')
  ok(picked(addons, 'Cold Outreach').error, 'a name that is not in a list')
})

check(
  'a monthly fee and a quarterly add-on are paid for together without a second interval',
  () => {
    const plan = checkoutPlan([...items, addons[0], addons[2]])
    same(plan.mode, 'subscription', 'the Monthly Fee is a subscription')
    same(plan.base, 'month', 'the checkout subscription is monthly')
    const names = plan.now.map(({ line }) => line.name)
    ok(!names.includes('Inventory SaaS'), 'a $0 line is left off the checkout')
    const ads = plan.now.find(({ line }) => line.name === ADS)
    same(ads.recurring, null, 'the first quarter of ads is charged once at the checkout')
    same(plan.later.length, 1, 'and the ads alone are left to subscribe to')
    same(plan.later[0].name, ADS, 'the line that comes back quarterly')
    const intervals = new Set(
      plan.now
        .filter(({ recurring }) => recurring)
        .map(({ recurring }) => `${recurring.interval}/${recurring.count}`)
    )
    same(
      [...intervals].join(),
      'month/1',
      'one interval on the checkout, which is all Stripe takes'
    )
  }
)

check('a sheet with nothing recurring is a plain payment', () => {
  const plan = checkoutPlan(linesOf([{ name: 'Logo Design', price: 500, per: 'once' }]))
  same(plan.mode, 'payment', 'nothing to subscribe to')
  same(plan.later.length, 0, 'nothing left for later')
})

check('a profile past its date, or paid, is not open', () => {
  same(stateOf(profile(), '2026-11-02'), 'open', 'inside the month')
  same(stateOf(profile({ good_until: '2026-12-02' }), '2026-12-02'), 'open', 'the last good day')
  same(stateOf(profile({ good_until: '2026-12-02' }), '2026-12-03'), 'expired', 'the day after')
  same(stateOf(profile({ status: 'paid' }), '2026-11-02'), 'paid', 'already paid')
})

check('the checkout charges the profile’s figures and names each line as the sheet does', () => {
  const chosen = [addons[0], addons[2]]
  const plan = checkoutPlan([...items, ...chosen])
  const claim = mintClaim()
  const products = new Map(plan.now.map(({ line }) => [line.name, productId(line.name)]))
  const body = proposalFields({ profile: profile(), key: KEY, plan, products, chosen, claim })
  const lines = []
  for (let at = 0; body.has(`line_items[${at}][quantity]`); at += 1) {
    lines.push({
      product: body.get(`line_items[${at}][price_data][product]`),
      cents: body.get(`line_items[${at}][price_data][unit_amount]`),
      every: body.get(`line_items[${at}][price_data][recurring][interval]`),
    })
  }
  same(lines.length, 4, 'site, Monthly Fee, first quarter of ads, outreach')
  same(lines[0].product, 'proposal_website_design', 'the site, by name')
  same(lines[0].cents, '250000', 'at $2,500')
  same(lines[0].every, null, 'once')
  same(lines[1].product, 'proposal_monthly_fee', 'the fee, by name')
  same(lines[1].every, 'month', 'monthly')
  same(lines[2].product, 'proposal_google_facebook_ads_setup_and_management', 'the ads, by name')
  same(lines[2].every, null, 'their first quarter, once')
  same(body.get('metadata[build_cents]'), '250000', 'the build the project opens with')
  same(body.get('metadata[monthly_cents]'), '27500', 'the fee and the outreach, monthly')
  same(body.get('metadata[addons]'), `${ADS} | Cold Outreach`, 'what was ticked')
  same(
    JSON.parse(body.get('metadata[later]'))[0].cents,
    100000,
    'the ads, left for the webhook at $1,000 a quarter'
  )
  same(new URL(body.get('success_url')).pathname, '/welcome', 'a paid buyer is signed in')
  same(
    body.get('cancel_url'),
    `https://www.taylorurl.com/pay?p=${KEY}`,
    'a back button returns to the sheet'
  )
  ok(
    claimHolds(
      body.get('metadata[claim]'),
      new URL(body.get('success_url')).searchParams.get('claim')
    ),
    'the session holds the hash of the key the buyer carries back'
  )
})

function recorder() {
  const sent = { status: null, body: null }
  return {
    sent,
    response: {
      setHeader() {},
      status(code) {
        sent.status = code
        return this
      },
      json(payload) {
        sent.body = payload
        return this
      },
    },
  }
}

/** Runs the endpoint with fake database and Stripe, recording every request. */
async function run(request, { row = profile() } = {}) {
  const original = globalThis.fetch
  const asked = []
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input)
    asked.push({ url, method: init.method || 'GET', body: init.body ? String(init.body) : '' })
    if (url.includes('/rest/v1/proposals')) return answer(row ? [row] : [])
    if (url.includes('api.stripe.com/v1/products/'))
      return answer({ error: { message: 'No such product' } }, 404)
    if (url.endsWith('api.stripe.com/v1/products')) return answer({ id: 'made' })
    if (url.includes('api.stripe.com/v1/checkout/sessions')) {
      return answer({ id: 'cs_test_pay', url: 'https://checkout.stripe.com/c/pay/cs_test_pay' })
    }
    throw new Error(`the endpoint reached somewhere unexpected: ${url}`)
  }
  const { sent, response } = recorder()
  try {
    await payHandler(
      {
        url: '/api/proposal',
        headers: { 'x-forwarded-for': `10.0.0.${Math.floor(Math.random() * 250)}` },
        ...request,
      },
      response
    )
  } finally {
    globalThis.fetch = original
  }
  return { sent, asked, stripe: asked.filter(call => call.url.includes('api.stripe.com')) }
}

check('a key that is not the shape of one is refused before the database is asked', async () => {
  const { sent, asked } = await run({ method: 'GET', query: { p: 'short' } })
  same(sent.status, 404, 'a malformed key')
  same(asked.length, 0, 'nothing reached')
})

check(
  'a key reads the sheet as it stands, figures in cents and nothing inside the profile',
  async () => {
    const { sent } = await run({ method: 'GET', query: { p: KEY } })
    same(sent.status, 200, 'the sheet')
    same(sent.body.client, 'Example Repair and Supply Inc.', 'who it is for')
    same(sent.body.items[0].cents, 250000, 'the site')
    same(sent.body.state, 'open', 'payable')
    same(sent.body.id, undefined, 'the profile id stays inside')
  }
)

check('a key nobody saved reads as no proposal', async () => {
  const { sent } = await run({ method: 'GET', query: { p: KEY } }, { row: null })
  same(sent.status, 404, 'no profile')
})

check('an add-on the sheet never offered opens nothing at Stripe', async () => {
  const { sent, stripe } = await run({ method: 'POST', body: { p: KEY, addons: ['Free Website'] } })
  same(sent.status, 400, 'refused')
  same(stripe.length, 0, 'Stripe never asked')
})

check('a price sent with the request changes nothing about the charge', async () => {
  const { sent, stripe } = await run({
    method: 'POST',
    body: {
      p: KEY,
      addons: ['Cold Outreach'],
      items: [{ name: 'Website Design', price: 1, per: 'once' }],
      price: 1,
    },
  })
  same(sent.status, 200, 'a checkout')
  const session = new URLSearchParams(
    stripe.find(call => call.url.includes('checkout/sessions')).body
  )
  same(
    session.get('line_items[0][price_data][unit_amount]'),
    '250000',
    'the site at the profile’s price'
  )
  same(sent.body.today, 275000 + 2500, 'due today, as the page shows it')
})

check('a paid proposal and an expired one open no checkout', async () => {
  const paid = await run({ method: 'POST', body: { p: KEY } }, { row: profile({ status: 'paid' }) })
  same(paid.sent.status, 409, 'paid')
  same(paid.stripe.length, 0, 'Stripe never asked for a paid proposal')
  const old = await run(
    { method: 'POST', body: { p: KEY } },
    { row: profile({ good_until: '2020-01-01' }) }
  )
  same(old.sent.status, 409, 'expired')
  same(old.stripe.length, 0, 'Stripe never asked for an expired one')
})

check('each line gets its own product the first time it is sold', async () => {
  const { stripe } = await run({ method: 'POST', body: { p: KEY, addons: [ADS] } })
  const made = stripe
    .filter(call => call.url.endsWith('/v1/products') && call.method === 'POST')
    .map(call => new URLSearchParams(call.body).get('id'))
    .sort()
  same(
    made.join(),
    [
      'proposal_google_facebook_ads_setup_and_management',
      'proposal_monthly_fee',
      'proposal_website_design',
    ].join(),
    'one product per line, named for it'
  )
})

// Loaded once the settings above are in place, since the modules it checks read them at load.
await import('./StripeProposalService.Settlement.test.js')

await finish({ hint: 'npm run check:proposal-pay' })

console.log(
  `proposal pay: all ${cases.length} cases pass; every figure charged is the one on the sheet`
)
