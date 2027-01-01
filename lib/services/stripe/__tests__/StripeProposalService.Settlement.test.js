// What a paid proposal opens at Stripe, records and says, once per payment.
// StripeProposalService.test.js runs these and reports them.
import { openArgs, purchaseNotice, purchaseOf } from '../../../../api/stripe-webhook.js'
import { check, ok, same } from '../../../../scripts/harness/CheckRunnerService.js'
import { ADS, PROFILE_ID, answer } from '../../../../scripts/stripe/ProposalFixtureUtility.js'
import { anchorAfter, laterLines, settleProposal } from '../StripeProposalService.js'

check('a later subscription first bills one period on, on the same day of the month', () => {
  const from = new Date(Date.UTC(2026, 10, 30, 15, 0, 0))
  const quarter = new Date((anchorAfter('quarter', from) + 600) * 1000)
  same(
    quarter.toISOString().slice(0, 10),
    '2027-02-28',
    'November 30 plus a quarter, in a short month'
  )
  const year = new Date((anchorAfter('year', new Date(Date.UTC(2028, 1, 29, 12))) + 600) * 1000)
  same(year.toISOString().slice(0, 10), '2029-02-28', 'a leap day plus a year')
  ok(anchorAfter('quarter', from) < from.getTime() / 1000 + 92 * 86400, 'inside the first period')
})

check('later lines on a session are read back or refused whole', () => {
  same(laterLines({ metadata: {} }).length, 0, 'none')
  same(
    laterLines({ metadata: { later: '[{"name":"Ads","cents":100000,"per":"quarter"}]' } }).length,
    1,
    'one'
  )
  same(
    laterLines({ metadata: { later: '[{"name":"Ads","cents":100000,"per":"once"}]' } }),
    null,
    'a one-time line cannot recur'
  )
  same(laterLines({ metadata: { later: 'not json' } }), null, 'unreadable')
})

function paidSession(overrides = {}) {
  return {
    id: 'cs_test_paid',
    mode: 'subscription',
    customer: 'cus_test_buyer',
    subscription: 'sub_test_monthly',
    payment_status: 'paid',
    metadata: {
      proposal: PROFILE_ID,
      business_name: 'Example Repair and Supply Inc.',
      addons: `${ADS} | Cold Outreach`,
      later: JSON.stringify([{ name: ADS, cents: 100000, per: 'quarter' }]),
      build_cents: '250000',
      monthly_cents: '27500',
    },
    ...overrides,
  }
}

async function settle(session, row) {
  const original = globalThis.fetch
  const asked = []
  const writes = []
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input)
    asked.push({
      url,
      method: init.method || 'GET',
      body: init.body ? String(init.body) : '',
      headers: init.headers || {},
    })
    if (url.includes('/rest/v1/proposals')) {
      if ((init.method || 'GET') === 'PATCH') {
        writes.push(JSON.parse(String(init.body)))
        return answer(null, 204)
      }
      return answer(row ? [row] : [])
    }
    if (url.includes('/v1/subscriptions/sub_test_monthly')) {
      return answer({ id: 'sub_test_monthly', default_payment_method: 'pm_test_card' })
    }
    if (url.includes('/v1/products/')) return answer({ id: 'p', active: true, name: ADS })
    if (url.endsWith('/v1/subscriptions')) return answer({ id: 'sub_test_quarterly' })
    throw new Error(`settling reached somewhere unexpected: ${url}`)
  }
  const { createClient } = await import('@supabase/supabase-js')
  const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  })
  try {
    const result = await settleProposal(db, session, process.env.STRIPE_SECRET_KEY)
    return { result, asked, writes }
  } finally {
    globalThis.fetch = original
  }
}

check(
  'the quarterly ads become their own subscription on the same card, starting a quarter on',
  async () => {
    const { result, asked, writes } = await settle(paidSession(), {
      id: PROFILE_ID,
      paid_session: null,
      paid_later: null,
    })
    same(result.later?.join(), 'sub_test_quarterly', 'the subscription opened')
    const opened = asked.find(call => call.url.endsWith('/v1/subscriptions'))
    const body = new URLSearchParams(opened.body)
    same(body.get('customer'), 'cus_test_buyer', 'the buyer')
    same(body.get('default_payment_method'), 'pm_test_card', 'the card the checkout saved')
    same(
      body.get('proration_behavior'),
      'none',
      'nothing billed now: the first quarter was on the checkout'
    )
    same(body.get('items[0][price_data][unit_amount]'), '100000', '$1,000')
    same(body.get('items[0][price_data][recurring][interval]'), 'month', 'in months')
    same(body.get('items[0][price_data][recurring][interval_count]'), '3', 'three of them')
    ok(
      Number(body.get('billing_cycle_anchor')) > Date.now() / 1000 + 80 * 86400,
      'first billed about a quarter on'
    )
    same(
      opened.headers['Idempotency-Key'],
      'proposal-later-cs_test_paid-quarter',
      'a retry gets the same subscription'
    )
    same(writes[0].status, 'paid', 'the profile is marked paid')
    same(writes[0].paid_later.length, 0, 'before anything is opened')
    same(writes[1].paid_later.join(), 'sub_test_quarterly', 'with what was opened')
    same(writes[0].paid_addons.join(), `${ADS},Cold Outreach`, 'and what was ticked')
  }
)

check('a second delivery of the same payment opens nothing more', async () => {
  const { result, asked } = await settle(paidSession(), {
    id: PROFILE_ID,
    paid_session: 'cs_test_paid',
    paid_later: ['sub_test_quarterly'],
  })
  same(result.repeat, true, 'recognised as done')
  same(asked.filter(call => call.url.includes('api.stripe.com')).length, 0, 'Stripe never asked')
})

check('a checkout that came from no proposal is left alone', async () => {
  const { result, asked } = await settle({ id: 'cs_link', metadata: {} }, null)
  same(result.skipped, true, 'skipped')
  same(asked.length, 0, 'nothing reached')
})

check('the purchase notice says what was ticked and what bills quarterly', () => {
  const session = paidSession()
  const args = openArgs(session, 'owner@example.com')
  same(args.p_deposit_cents, 250000, 'the project opens with the build alone')
  const notice = purchaseNotice(purchaseOf(session, args))
  ok(notice.text.includes('Cold Outreach'), 'the add-on ticked')
  ok(notice.text.includes('$1,000.00 a quarter'), 'the ads, quarterly')
  ok(notice.text.includes('$275.00 a month'), 'the monthly: fee and outreach')
})
