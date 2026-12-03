/** Checks that outbound calls carry an abort signal, since a stalled request holds the job open until it is killed. */ import {
  USER_AGENT,
  findSite,
} from '../../prospects/SiteSearchService.js'
import { ensureShot } from '../ShotService.js'
import { cases, check, finish, ok, same } from '../../../../../scripts/harness/checks.js'

const PROSPECT = { name: 'Baytown Plumbing', town: 'Baytown', phone: '281-555-0134' }

/** The refusal a signal raises when its time runs out. */
const timedOut = () =>
  Object.assign(new Error('The operation was aborted'), { name: 'TimeoutError' })

/** A stand-in for the storage half of a Supabase client, recording what it stored. */
function storage() {
  const stored = []
  return {
    stored,
    db: {
      storage: {
        from: () => ({
          list: async () => ({ data: [] }),
          upload: async (path, bytes) => {
            stored.push({ path, bytes })
            return { error: null }
          },
          getPublicUrl: path => ({ data: { publicUrl: `https://cdn.example/${path}` } }),
        }),
      },
    },
  }
}

/** An answer from the capture service, carrying an image of `type` made of `bytes`. */
const image = (type, bytes) => () => ({
  ok: true,
  headers: { get: () => type },
  arrayBuffer: async () => new Uint8Array(bytes).buffer,
})

/** What the service answers with before it has rendered a URL it has not seen. */
const holding = image('image/gif', [71, 73, 70])

const capture = image('image/png', [137, 80, 78, 71])

/** How `findSite` asked for each candidate, when none of them answered. */
async function candidateRequests() {
  const inits = []
  await findSite(PROSPECT, async (url, init) => {
    inits.push(init)
    throw new Error('did not answer')
  })
  return inits
}

check('findSite gives every candidate a signal', async () => {
  const inits = await candidateRequests()
  same(inits.length, 6, 'candidates tried')
  for (const init of inits) {
    ok(init?.signal instanceof AbortSignal, 'a candidate was fetched with no signal')
    same(init.redirect, 'follow', 'redirect handling')
  }
})

check('findSite says who it is on every candidate', async () => {
  // Hosts that refuse clients with no user agent look missing, so the business would read as having no site.
  const inits = await candidateRequests()
  for (const init of inits) {
    same(init?.headers?.['User-Agent'], USER_AGENT, 'the client a candidate was asked as')
    ok(init?.headers?.Accept?.includes('text/html'), 'a candidate asked for no particular page')
  }
})

check('a candidate that times out does not end the search', async () => {
  let asked = 0
  const site = await findSite(PROSPECT, async url => {
    asked += 1
    if (asked < 6) throw timedOut()
    return { ok: true, url, text: async () => '<p>Baytown Plumbing, 281-555-0134</p>' }
  })
  same(asked, 6, 'candidates tried')
  same(site, 'https://plumbing.org', 'the site found')
})

check('ensureShot gives its request a signal', async () => {
  const { db, stored } = storage()
  const inits = []
  const url = await ensureShot(
    db,
    { id: 'p1', website: 'https://example.com' },
    {
      budgetMs: 100,
      get: async (target, init) => {
        inits.push({ target, init })
        return capture()
      },
    }
  )
  same(inits.length, 1, 'requests made')
  ok(inits[0].init?.signal instanceof AbortSignal, 'the capture was fetched with no signal')
  ok(inits[0].target.endsWith('https://example.com'), 'the URL asked for')
  same(stored.length, 1, 'captures stored')
  same(url, 'https://cdn.example/p1.png', 'the URL returned')
})

check('a spent budget stops ensureShot rather than the platform', async () => {
  const { db } = storage()
  let asked = 0
  const started = Date.now()
  const url = await ensureShot(
    db,
    { id: 'p2', website: 'https://example.com' },
    {
      budgetMs: 100,
      get: async () => {
        asked += 1
        return holding()
      },
    }
  )
  same(asked, 1, 'requests made once the budget is spent')
  same(url, null, 'the answer with no capture')
  ok(Date.now() - started < 1000, 'a spent budget was paid for with a pause')
})

check('a budget with room left retries the holding image', async () => {
  const { db } = storage()
  let asked = 0
  const url = await ensureShot(
    db,
    { id: 'p3', website: 'https://example.com' },
    {
      budgetMs: 6000,
      get: async () => {
        asked += 1
        return holding()
      },
    }
  )
  same(asked, 2, 'requests made inside a budget holding one pause')
  same(url, null, 'the answer with no capture')
})

check('the signal is sized to the budget, not to the service', async () => {
  const { db } = storage()
  const started = Date.now()
  // Only the abort signal can end this, so it must fire at the budget, not the normal timeout.
  const aborted = await ensureShot(
    db,
    { id: 'p4', website: 'https://example.com' },
    {
      budgetMs: 150,
      get: (target, init) =>
        new Promise((resolve, reject) => {
          const answer = setTimeout(() => resolve(capture()), 5000)
          init.signal.addEventListener('abort', () => {
            clearTimeout(answer)
            reject(timedOut())
          })
        }),
    }
  )
  same(aborted, null, 'the answer when the signal fired')
  ok(Date.now() - started < 2000, 'the signal did not fire at the budget it was given')
})

await finish()

console.log(`outreach timeouts: ${cases.length} checks passed`)
