// A payment opens the buyer's account on both paths and signs them in with a one-time key, never
// the session id, which leaks through URLs. Run: npm run check:buyer-path

import {
  claimHolds,
  claimReturnUrl,
  mintClaim,
  withinClaimWindow,
} from '../../../utils/stripe/ClaimUtility.js'
import { claimSpent } from '../BuyerService.js'
import { cases, check, finish, same } from '../../../../scripts/harness/CheckRunnerService.js'
import { read } from '../../../../scripts/harness/FileReadService.js'

// Set before the endpoint is imported: it reads the Stripe key at load and answers
// 503 without one. The stub below answers every request, so nothing goes out.
process.env.STRIPE_SECRET_KEY = 'sk_test_not_a_real_key'
process.env.SUPABASE_URL = 'https://project.supabase.test'
process.env.SUPABASE_SERVICE_ROLE_KEY = 'service_role_not_a_real_key'
process.env.SUPABASE_ANON_KEY = 'anon_not_a_real_key'

const { default: claimEndpoint } = await import('../../../../api/checkout-claim.js')

const WELCOME = 'src/views/auth/WelcomeView.jsx'
const LOGIN = 'src/views/auth/LoginView.jsx'
const SIGN_IN = 'src/services/sessions/LinkSignInService.js'
const SHELL = 'src/views/auth/parts/AuthShell.jsx'
const NEXT = 'src/views/auth/parts/AuthNext.jsx'
const READER = 'src/services/checkout/CheckoutClaimService.js'
const CLAIM = 'api/checkout-claim.js'
const LINK = 'api/checkout-link.js'
const WEBHOOK = 'api/stripe-webhook.js'
const FORGOT = 'src/views/auth/ForgotPasswordView.jsx'
const ROUTES = 'src/constants/routes/RouteConstants.js'

// Runs the endpoint against stubbed Stripe and Supabase: only running it can show
// that a second arrival with the same URL gets nothing.

const STRIPE = 'https://api.stripe.com/v1/checkout/sessions/'
const AUTH = 'https://project.supabase.test/auth/v1'

const sessions = new Map()
const accounts = new Map()
let asked = []

/** What either service sends back, in the shape its client library reads. */
const answer = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json',
      // Without `code` the already-registered case would be matched by message text alone.
      'x-supabase-api-version': '2024-01-01',
    },
  })

globalThis.fetch = async (input, init = {}) => {
  const url = String(input)
  const method = init.method || 'GET'
  const sent = init.body ? JSON.parse(init.body) : {}
  asked.push(`${method} ${url.replace(AUTH, '').replace(STRIPE, 'stripe/')}`)

  if (url.startsWith(STRIPE)) {
    const session = sessions.get(url.slice(STRIPE.length))
    return session ? answer(200, session) : answer(404, { error: { message: 'No such session.' } })
  }

  if (url === `${AUTH}/admin/users` && method === 'POST') {
    const address = String(sent.email).toLowerCase()
    if (accounts.has(address)) {
      return answer(422, {
        code: 'email_exists',
        msg: 'A user with this email address has already been registered',
      })
    }
    const made = {
      id: `00000000-0000-4000-8000-${String(accounts.size + 1).padStart(12, '0')}`,
      email: address,
      email_confirmed_at: sent.email_confirm ? new Date().toISOString() : null,
      user_metadata: sent.user_metadata || {},
      app_metadata: {},
    }
    accounts.set(address, made)
    return answer(200, made)
  }

  if (url === `${AUTH}/admin/generate_link` && method === 'POST') {
    const account = accounts.get(String(sent.email).toLowerCase())
    if (!account) return answer(404, { code: 'user_not_found', msg: 'User not found' })
    return answer(200, {
      action_link: 'https://project.supabase.test/auth/v1/verify?token=stub',
      email_otp: '123456',
      hashed_token: `pkce_${account.id}`,
      redirect_to: '',
      verification_type: 'magiclink',
      ...account,
    })
  }

  if (url.startsWith(`${AUTH}/admin/users/`) && method === 'PUT') {
    const id = url.slice(`${AUTH}/admin/users/`.length)
    const account = [...accounts.values()].find(held => held.id === id)
    if (!account) return answer(404, { code: 'user_not_found', msg: 'User not found' })
    Object.assign(account, sent)
    return answer(200, account)
  }

  throw new Error(`nothing stubs ${method} ${url}`)
}

/** One checkout, as Stripe hands it back, with a key already minted for it. */
function paidCheckout(id, { openedAt = Date.now(), key } = {}) {
  const claim = key || mintClaim()
  sessions.set(id, {
    id,
    payment_status: 'paid',
    created: Math.floor(openedAt / 1000),
    customer_details: { email: 'buyer@example.com', name: 'Dana Reyes' },
    metadata: { business_name: 'Lawton Park', claim: claim.hash },
  })
  return claim
}

/** One arrival back from Stripe, answered by the endpoint. */
async function arrives(session, claim) {
  asked = []
  const out = { status: 0, body: null }
  const response = {
    setHeader() {
      return this
    },
    status(code) {
      out.status = code
      return this
    },
    json(payload) {
      out.body = payload
      return this
    },
  }
  await claimEndpoint(
    {
      method: 'POST',
      url: '/api/checkout-claim',
      headers: {},
      socket: { remoteAddress: '203.0.113.7' },
      body: { session, claim },
    },
    response
  )
  return { ...out, asked: [...asked] }
}

const first = paidCheckout('cs_test_thefirstarrival')
const opened = await arrives('cs_test_thefirstarrival', first.token)
const again = await arrives('cs_test_thefirstarrival', first.token)

const forged = paidCheckout('cs_test_akeythatisnotone')
const wrong = await arrives('cs_test_akeythatisnotone', mintClaim().token)

paidCheckout('cs_test_openedlastweek', { openedAt: Date.now() - 8 * 24 * 3600 * 1000, key: forged })
const stale = await arrives('cs_test_openedlastweek', forged.token)

sessions.set('cs_test_neverpaidforat', {
  id: 'cs_test_neverpaidforat',
  payment_status: 'unpaid',
  created: Math.floor(Date.now() / 1000),
  customer_details: { email: 'browser@example.com', name: 'Sam Ellis' },
  metadata: {},
})
const unpaid = await arrives('cs_test_neverpaidforat', first.token)

check('the first arrival opens an account and is handed the way into it', () => {
  same(opened.status, 200, 'the arrival is answered')
  same(opened.body.email, 'buyer@example.com', 'the address that paid comes back')
  same(opened.body.business, 'Lawton Park', 'and the business the checkout was opened for')
  same(Boolean(opened.body.token), true, 'a way in comes back with it')
  same(opened.body.type, 'magiclink', 'named as what it is, so the browser redeems it correctly')

  const made = accounts.get('buyer@example.com')
  same(Boolean(made), true, 'the account exists')
  same(made.user_metadata.full_name, 'Dana Reyes', 'under the name on the card')
  same(
    Boolean(made.email_confirmed_at),
    true,
    'confirmed, since a card at that address is stronger'
  )
})

check('the same URL a second time opens nothing', () => {
  same(again.status, 200, 'the second arrival is still answered')
  same(again.body.email, 'buyer@example.com', 'and still names the address that paid')
  same(again.body.token, undefined, 'but is handed no way in')
  same(
    accounts.get('buyer@example.com').app_metadata.claimed_checkouts.join(),
    'cs_test_thefirstarrival',
    'because the key was spent on the first'
  )
})

check('a key that is not this checkout is refused before an account is touched', () => {
  same(wrong.status, 200, 'the buyer is still named back')
  same(wrong.body.email, 'buyer@example.com', 'so the screen can say what address to use')
  same(wrong.body.token, undefined, 'and handed no way in')
  same(
    wrong.asked.filter(call => !call.startsWith('GET stripe/')).join() || 'nothing',
    'nothing',
    'nothing but Stripe was reached'
  )
})

check('a key past its window is refused the same way', () => {
  same(stale.status, 200, 'the buyer is still named back')
  same(stale.body.token, undefined, 'and handed no way in')
  same(
    stale.asked.filter(call => !call.startsWith('GET stripe/')).join() || 'nothing',
    'nothing',
    'nothing but Stripe was reached'
  )
})

check('a checkout nobody paid for reads back as nothing', () => {
  same(unpaid.status, 404, 'an unpaid session is answered as one that does not exist')
  same(unpaid.body.email, undefined, 'and gives up no address')
  same(accounts.has('browser@example.com'), false, 'nor opens an account for whoever asked')
})

check('the site offers nobody a way to sign up', () => {
  const routes = read(ROUTES)
  same(/key: 'Signup'/.test(routes), false, 'no sign-up route is mounted')
  for (const path of [
    'src/components/navigation/Navigation.jsx',
    'src/components/navigation/NavSearchEntry.jsx',
    LOGIN,
  ]) {
    same(read(path).includes('/signup'), false, `${path} offers no way to a sign-up screen`)
  }
})

check('the endpoint that opens a checkout returns the buyer to the shared address', () => {
  const source = read(LINK)
  same(source.includes('claimReturnUrl(SITE_URL'), true, `${LINK} uses the shared return address`)
  same(source.includes("'metadata[claim]': claim.hash"), true, `${LINK} leaves only the hash`)
  // Anything holding the session could mint a sign-in from a stored token.
  same(source.includes('claim.token,'), false, `${LINK} does not send the token to Stripe`)
})

check('the return address carries the session and the key, and nothing else', () => {
  const { token } = mintClaim()
  const url = claimReturnUrl('https://www.taylorurl.com', token)
  same(url.includes('/welcome?'), true, 'a paid checkout lands on the welcome screen')
  same(url.includes('session_id={CHECKOUT_SESSION_ID}'), true, 'Stripe fills the session in')
  same(url.includes(`claim=${token}`), true, 'the key rides back with it')
})

check('a key is recognised only by the checkout that minted it', () => {
  const mine = mintClaim()
  const other = mintClaim()
  same(claimHolds(mine.hash, mine.token), true, 'the key that was minted is accepted')
  same(claimHolds(mine.hash, other.token), false, 'another checkout key is refused')
  same(claimHolds(mine.hash, ''), false, 'no key is refused')
  same(claimHolds(mine.hash, mine.hash), false, 'the hash is not itself a key')
  same(claimHolds('', mine.token), false, 'a session carrying no hash accepts nothing')
  same(claimHolds(undefined, mine.token), false, 'nor one carrying nothing at all')
})

check('a key stops working once its window has gone by', () => {
  const now = Date.now()
  const seconds = at => Math.floor(at / 1000)
  same(withinClaimWindow(seconds(now), now), true, 'a checkout opened now is inside it')
  same(withinClaimWindow(seconds(now - 23 * 3600 * 1000), now), true, 'and one from this morning')
  same(withinClaimWindow(seconds(now - 25 * 3600 * 1000), now), false, 'yesterday is outside it')
  same(withinClaimWindow(undefined, now), false, 'a session with no time on it is outside it')
})

check('a key works once', () => {
  const account = { app_metadata: { claimed_checkouts: ['cs_test_first'] } }
  same(claimSpent(account, 'cs_test_first'), true, 'the checkout already claimed is refused')
  same(claimSpent(account, 'cs_test_second'), false, 'a different checkout is not')
  same(
    claimSpent({}, 'cs_test_first'),
    false,
    'an account that has claimed nothing refuses nothing'
  )

  const endpoint = read(CLAIM)
  same(endpoint.includes('claimSpent(data.user, session.id)'), true, 'the endpoint asks')
  same(endpoint.includes('spendClaim(db'), true, 'and spends the key it is about to answer with')
  // Spent before the token is handed over: nothing runs after it is redeemed.
  same(
    endpoint.indexOf('spendClaim(db') < endpoint.indexOf('data.properties.hashed_token,'),
    true,
    'the key is spent before it leaves the function'
  )
})

check('the session id alone opens nothing', () => {
  const endpoint = read(CLAIM)
  const guarded = endpoint.indexOf('const earned =')
  same(guarded > 0, true, 'the key is weighed before an account is reached for')
  same(endpoint.indexOf('const way = await wayIn(') > guarded, true, 'and reached for only after')
  same(
    endpoint.includes('if (!earned) return response.status(200).json(buyer)'),
    true,
    'a bare id answers with the buyer and no way in'
  )
})

check('an unpaid checkout reads back as nothing at all', () => {
  const endpoint = read(CLAIM)
  same(endpoint.includes("payment_status !== 'paid'"), true, 'an unpaid session is not readable')
  // No price in the URL: a quoted price readable from a link can reach another prospect.
  const answered = endpoint.slice(endpoint.indexOf('const buyer = {'))
  for (const filled of ['email,', 'name:', 'business:']) {
    same(answered.includes(filled), true, `the endpoint answers with ${filled.replace(/[,:]/, '')}`)
  }
  for (const figure of ['amount_total', 'build_cents', 'monthly_cents']) {
    same(endpoint.includes(figure), false, `no ${figure} is answered with`)
  }
})

check('the account is opened on both paths a payment is learned about', () => {
  same(read(WEBHOOK).includes('openBuyerAccount(db'), true, 'the webhook opens it')
  same(read(CLAIM).includes('openBuyerAccount(db'), true, 'the returning browser opens it')

  // `project_open` attaches a build only to an account that already exists.
  const webhook = read(WEBHOOK)
  same(
    webhook.indexOf('openBuyerAccount(db') < webhook.indexOf("db.rpc('project_open'"),
    true,
    'the account is there before the project looks for one'
  )
  // Opening the account must never stop the project row from being written.
  same(
    webhook.includes('stripe-webhook: the buyer account was not opened'),
    true,
    'a refused account is logged rather than raised'
  )
})

check('the key comes out of the address bar as soon as it has been read', () => {
  const welcome = read(WELCOME)
  same(welcome.includes('navigate(id ? `/welcome?session_id='), true, 'the address is replaced')
  same(welcome.includes('replace: true'), true, 'and replaced rather than pushed')
  // A refresh after the key is spent still needs the address the build waits under.
  same(welcome.includes('encodeURIComponent(id)'), true, 'the session id is kept')
})

check('the screen asks a buyer for nothing', () => {
  const welcome = read(WELCOME)
  same(welcome.includes('claimCheckout('), true, 'it spends the key itself')
  same(welcome.includes('signInWithToken('), true, 'and turns what comes back into a session')
  same(read(SIGN_IN).includes('verifyOtp('), true, 'by redeeming the token it was handed')
  same(welcome.includes('<Navigate to="/console" replace />'), true, 'then leaves for the console')
  same(welcome.includes('claimed.current'), true, 'the claim is made once')
})

check('a buyer is offered no way back to the site', () => {
  const shell = read(SHELL)
  same(
    /\) : \(\s*<>\s*<Link to="\/"(?:(?!<\/>)[^])*<Link to="\/" className="tu-act tu-auth-back">/.test(
      shell
    ),
    true,
    'the way out is drawn only for a reader who has not paid'
  )
  // The wordmark gets clicked without being read, so it is not a link for buyers.
  same(
    /bought \? \(\s*<Logo \/>\s*\) : \(/.test(shell),
    true,
    'the wordmark is a mark rather than a door for a buyer'
  )
  same(
    read(WELCOME).includes('bought'),
    true,
    'the screen after a payment says which arrival it is'
  )
})

check('a buyer is not sold what they hold a receipt for', () => {
  same(
    read(WELCOME).includes('scene={<AuthNext business={buyer?.business} />}'),
    true,
    'the panel says what happens next rather than why to hold an account'
  )
  same(
    read(SHELL).includes('{!bought && <SitesUp />}'),
    true,
    'the uptime figures are drawn only for a reader who has not paid'
  )

  // A buyer already has the account, so nothing here pitches one.
  const next = read(NEXT)
  for (const sold of ['Live Readers', 'Traffic', 'Sources', 'Page Speed', 'Uptime']) {
    same(next.includes(sold), false, `the buyer panel does not pitch ${sold}`)
  }
})

check('the panel names the three things the tracker opens by asking for', () => {
  // Seeded per project by `project_seed_tasks`; the panel must name the same three.
  const next = read(NEXT)
  for (const ask of ['logo', 'words', 'photographs']) {
    same(next.toLowerCase().includes(ask), true, `the panel names ${ask}`)
  }
})

check('a key that does not work still leaves a way in', () => {
  const welcome = read(WELCOME)
  same(
    welcome.includes('`/forgot-password?email=${encodeURIComponent(address)}`'),
    true,
    'the reset carries the address that paid'
  )
  same(welcome.includes("to: '/login'"), true, 'and a buyer who already has a password can use it')
  // A wrong prefill sends the link nowhere with no explanation.
  const forgot = read(FORGOT)
  same(forgot.includes("query.get('email')"), true, 'the reset screen reads the address back')
  same(forgot.includes('autoFocus={!email}'), true, 'focus goes to what is still empty')
})

check('a lookup that fails costs a buyer nothing', () => {
  const reader = read(READER)
  same(reader.includes('return null'), true, 'every failure answers null')
  same(reader.includes('catch {'), true, 'nothing thrown reaches the screen')
  // Falls back to offering a password; an internal error must never reach a buyer.
  same(/\bthrow new\b/.test(reader), false, 'the reader raises nothing of its own')
})

await finish()

console.log(`buyer path: all ${cases.length} cases pass; a payment ends inside the console`)
