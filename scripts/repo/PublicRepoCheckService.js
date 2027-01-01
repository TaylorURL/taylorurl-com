/**
 * The repo is public: fails on any live Stripe id or any email address at a
 * domain the studio does not own. Customer facts belong in the database.
 */

import { execFileSync } from 'node:child_process'
import { PORTFOLIO_PROJECTS } from '../../src/constants/portfolio/PortfolioConstants.js'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fail, finish } from '../harness/CheckRunnerService.js'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')

/** Domains the studio owns, which are its own to publish. */
const OURS = [
  'taylorurl.com',
  'taylor.website',
  'taylorwebsite.com',
  'baytownwebdevelopment.com',
  'gettaylorurl.com',
  'baytownwebdesign.com',
  'lonestarsite.com',
]

/** Hosts a fixture may use because nobody can register them. RFC 2606 and 6761. */
const RESERVED = /(^|\.)(example\.(com|org|net)|example|test|invalid|localhost)$/

/** Services the code talks to or blocks; not customers. */
const VENDORS = new Set([
  'anthropic.com',
  'cursor.com',
  'github.com',
  'google.com',
  'guerrillamail.com',
  'mailinator.com',
  'microsoft.com',
  'openai.com',
  'resend.com',
  'sentry.io',
  'stripe.com',
  'supabase.co',
  'supabase.com',
  'vercel.com',
  'yelp.com',
  'yopmail.com',
])

/** Made-up domains already in test data. New test data should use a reserved domain. */
const FIXTURES = new Set([
  'alfa.com',
  'b.com',
  'contest.co.uk',
  'example.company',
  'examples.com',
  'invalidation.org',
  'localhost.com',
  'my-example.com',
  'notexample.com',
  'realbusiness.com',
  'shop.com',
  'site.com',
  'testing.com',
  'yourbusiness.com',
  'yourcompany.com',
])

/** Clients already public on the portfolio page; read from there so the list never goes stale. */
const PORTFOLIO = new Set(
  PORTFOLIO_PROJECTS.map(project =>
    String(project.displayUrl || '')
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .split('/')[0]
      .toLowerCase()
  ).filter(Boolean)
)

/** Retina and asset filenames read as addresses. They are not. */
const ASSET = /\.(png|jpe?g|webp|svg|gif|avif|ico)$/i

/** Allowed one by one, since allowing all of gmail.com would hide real customer addresses. */
const ALLOWED = new Set([
  // GitHub's private address for the commit author.
  '194311257+bradley-t-t@users.noreply.github.com',
  // Example address in marketing copy.
  'yourbusiness@gmail.com',
])

const READABLE = /\.(js|jsx|mjs|cjs|json|md|html|py|yml|yaml)$/

const tracked = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' })
  .split('\n')
  .filter(name => READABLE.test(name) && name !== 'package-lock.json')

/** A live Stripe identifier names one record in the account. */
const STRIPE_ID = /\b(cus|sub|in|pi|cs|prod|price|ch|card|pm)_[A-Za-z0-9]{14,}\b/g

const ADDRESS = /\b[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+\.)+[A-Za-z]{2,}\b/g

for (const name of tracked) {
  let body
  try {
    body = readFileSync(join(ROOT, name), 'utf8')
  } catch {
    continue
  }

  body.split('\n').forEach((line, index) => {
    const where = `${name}:${index + 1}`

    for (const [id] of line.matchAll(STRIPE_ID)) {
      // Test ids mark themselves with one of these words.
      if (/sample|fixture|example|test|fake|xxxx/i.test(id)) continue
      fail(`${where}: a Stripe identifier, ${id}`)
    }

    for (const [address, ,] of line.matchAll(ADDRESS)) {
      const domain = address.slice(address.lastIndexOf('@') + 1).toLowerCase()
      if (ALLOWED.has(address.toLowerCase())) continue
      if (ASSET.test(domain)) continue
      if (OURS.includes(domain)) continue
      if (RESERVED.test(domain)) continue
      if (VENDORS.has(domain)) continue
      if (FIXTURES.has(domain)) continue
      if (PORTFOLIO.has(domain)) continue
      fail(`${where}: an address at a domain the studio does not own, ${address}`)
    }
  })
}

await finish({
  hint:
    'This tree names people it may not name in public. A customer fact belongs in the database.\n' +
    'A fixture belongs on example.com or a reserved top level, which nobody can register.',
})

console.log(
  `public repo: ${tracked.length} tracked files carry no Stripe identifier and no address ` +
    'outside the studio’s own domains and the reserved ones'
)
