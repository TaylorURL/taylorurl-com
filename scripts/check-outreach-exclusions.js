/**
 * Holds the outreach pipeline to writing to people at businesses that can buy
 * from it, and to never writing to a domain that has been held off.
 *
 * Three things are asserted. A held domain is refused everywhere an address
 * is read: by the shape check the queue and the transport share, and by the
 * row rule the enricher and its sweep share, against the site and the address
 * both. A business too large to buy is caught off its name, off its host, and
 * off the signs its own pages carry, while the ordinary shops those signals
 * could be mistaken for are not. And an address is read for who it reaches,
 * so only a person's name is ever taken, never a department's inbox or the
 * shop's open one, and the queue shows none of what the sender would refuse.
 *
 * Nothing here fetches a page or reaches the database. Every page is a string
 * and every row is a literal.
 */

import {
  HELD_REASON,
  corporateReason,
  corporateSignsIn,
  heldDomainOf,
  oversizedReason,
  rowRuleOf,
} from '../lib/outreach/exclusions.js'
import { mailboxKind, shapeOf } from '../lib/outreach/address.js'
import { contactIn } from '../api/outreach/enrich.js'
import { queueFor } from '../lib/outreach/queue.js'

const cases = []
const check = (name, run) => cases.push([name, run])

const same = (got, want, what) => {
  if (got !== want)
    throw new Error(`${what}: got ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`)
}

const ok = (condition, what) => {
  if (!condition) throw new Error(what)
}

// -- the held list, which a person wrote by hand ----------------------------

check('a held domain is read with its www and everything underneath it', () => {
  for (const host of ['smyrnareadymix.com', 'www.smyrnareadymix.com', 'mail.smyrnareadymix.com']) {
    same(heldDomainOf(host), 'smyrnareadymix.com', host)
  }
  same(heldDomainOf('notsmyrnareadymix.com'), null, 'a longer name that ends the same way')
  same(heldDomainOf(null), null, 'no host')
})

check(
  'an address at a held domain fails the shape, which the queue and the transport share',
  () => {
    same(shapeOf('lsmith@smyrnareadymix.com')?.reason, 'held_domain', 'held address')
    same(shapeOf('anybody@mail.smyrnareadymix.com')?.reason, 'held_domain', 'held subdomain')
  }
)

check('a row is held off its site and off its address alike', () => {
  same(
    rowRuleOf({
      name: 'SRM Concrete',
      trade: 'concrete contractor',
      website: 'https://www.smyrnareadymix.com/',
      email: null,
    }),
    HELD_REASON,
    'by site'
  )
  same(
    rowRuleOf({
      name: 'A Concrete Yard',
      trade: 'concrete contractor',
      website: null,
      email: 'yard@smyrnareadymix.com',
    }),
    HELD_REASON,
    'by address'
  )
})

// -- size, read off the name and the host -----------------------------------

check('a name that says the company is too large is caught', () => {
  for (const name of [
    'Gulf Coast Ready Mix',
    'Baytown Chemicals',
    'Channel Logistics LLC',
    'Acme Holdings',
    'Bayport Terminal',
    'Texas Gulf Manufacturing',
    'Coastal Industries',
  ]) {
    ok(oversizedReason(name, 'example.com')?.startsWith('too large:'), `${name} was not caught`)
  }
})

check('a host that says the same is caught when the name does not', () => {
  const reason = oversizedReason("Cowboy's Services, Inc.", 'cowboysreadymix.com')
  same(reason, 'too large: readymix in the domain', 'host reason')
})

check('an ordinary shop is not read as too large', () => {
  for (const [name, host] of [
    ['Synergy Plumbing', 'synergyplumbing.com'],
    ['Pipeline Plumbing LLC', 'pipelineplumbing.com'],
    ['Johnson Enterprises', 'johnsonenterprises.com'],
    ['Brooks Concrete Inc', 'brooksconcreteinc.com'],
    ['Texas Energy Electric', 'texasenergyelectric.com'],
    ['A&G Welding Specialty LLC', 'agweldingllc.com'],
  ]) {
    same(oversizedReason(name, host), null, `${name} was caught`)
  }
})

check('the row rule reads size after the rules that came before it', () => {
  const reason = rowRuleOf({
    name: 'Bayou Aggregates',
    trade: 'concrete contractor',
    website: 'https://bayouaggregates.com/',
    email: null,
  })
  same(reason, 'too large: aggregates', 'oversized row')
  same(
    rowRuleOf({
      name: 'Danny’s Landscaping',
      trade: 'landscaping',
      website: 'http://dannyslandscapingtx.com/',
      email: 'danny@dannyslandscapingtx.com',
    }),
    null,
    'an ordinary row'
  )
})

// -- size, read off the site ------------------------------------------------

const SHOP = `<html><body><nav><a href="/">Home</a><a href="/services">Services</a>
<a href="/contact">Contact</a></nav><p>Family owned since 1998. Call us today.</p>
<footer><a href="/privacy">Privacy Policy</a></footer></body></html>`

check('a careers page handed to a hiring system is one sign on its own', () => {
  const html = `${SHOP}<a href="https://acme.wd5.myworkdayjobs.com/en-US/careers">Careers</a>`
  const signs = corporateSignsIn(html)
  same(signs[0], 'hiring through myworkdayjobs.com', 'the sign')
  same(corporateReason(signs), 'too large: site carries hiring through myworkdayjobs.com', 'reason')
})

check('a relative careers link is not read as a host', () => {
  same(corporateSignsIn(`${SHOP}<a href="/careers">Careers</a>`).length, 0, 'signs')
})

check('an investor relations page is one sign on its own', () => {
  const signs = corporateSignsIn(`${SHOP}<a href="/investors">Investor Relations</a>`)
  same(signs.length, 1, 'signs')
  same(signs[0], 'investor relations', 'the sign')
})

check('an enterprise content system is read off the markup', () => {
  ok(corporateSignsIn(`${SHOP}<img src="/content/dam/site/logo.png">`).length, 'AEM path')
  ok(
    corporateSignsIn(`${SHOP}<script src="/-/media/sitecore/base.js"></script>`).length,
    'Sitecore'
  )
})

check('one hint settles nothing and two together do', () => {
  same(corporateSignsIn(`${SHOP}<a href="/careers">Careers</a>`).length, 0, 'careers alone')
  const two = corporateSignsIn(
    `${SHOP}<a href="/careers">Careers</a><a href="/locations">Our Locations</a>`
  )
  same(two.length, 2, 'two hints')
})

check("a shop's page carries no sign at all", () => {
  same(corporateSignsIn(SHOP).length, 0, 'signs')
  same(corporateSignsIn('').length, 0, 'empty page')
})

// -- who a mailbox reaches --------------------------------------------------

check('a department is read whole, by its parts and by its opening', () => {
  for (const box of [
    'sales',
    'support',
    'admin',
    'marketing',
    'newsletter',
    'customercare',
    'serviceusa',
    'dispatch.corpuschristi',
    'csi-customer-service',
    'ap',
    'hr',
    'frontdesk',
    'quotes',
    'team',
    'patientservices',
    'sales_team',
    'Support2',
  ]) {
    same(mailboxKind(box), 'department', box)
  }
})

check("the business's open inbox is general", () => {
  for (const box of ['info', 'hello', 'contact', 'office', 'mail', 'info.pasadena', 'Info']) {
    same(mailboxKind(box), 'general', box)
  }
})

check('a name is a person', () => {
  for (const box of ['jane', 'jsmith', 'jane.doe', 'drcordova', 'bhammack', 'marco', 'j-smith']) {
    same(mailboxKind(box), 'person', box)
  }
})

check('a machine is neither', () => {
  same(mailboxKind('noreply'), 'unreachable', 'noreply')
})

check('anything but a person fails the shape', () => {
  same(shapeOf('sales@realbusiness.com')?.reason, 'not_a_person', 'sales')
  same(shapeOf('csi-customer-service@realbusiness.com')?.reason, 'not_a_person', 'compound')
  same(shapeOf('info@realbusiness.com')?.reason, 'not_a_person', 'info')
  same(shapeOf('jane@realbusiness.com'), null, 'jane')
})

// -- which address a page gives up -------------------------------------------

const page = (...addresses) =>
  `<html><body>${addresses.map(a => `<a href="mailto:${a}">${a}</a>`).join(' ')}</body></html>`

check('a person is taken past the open inbox printed before them', () => {
  const best = contactIn(page('info@shop.com', 'jane@shop.com'), 'www.shop.com', 1)
  same(best?.email, 'jane@shop.com', 'address')
  same(best?.score, 10, 'score')
})

check('a page printing nothing but shared inboxes gives up nothing', () => {
  same(contactIn(page('sales@shop.com', 'info@shop.com'), 'shop.com', 1), null, 'info')
  same(
    contactIn(page('sales@shop.com', 'support@shop.com', 'hr@shop.com'), 'shop.com', 2),
    null,
    'departments'
  )
})

check("a person at somebody else's domain is not the shop's address", () => {
  same(contactIn(page('bob@gmail.com'), 'shop.com', 1), null, 'other domain')
})

check('the contact page outranks the footer', () => {
  same(contactIn(page('jane@shop.com'), 'shop.com', 2)?.score, 20, 'person on the contact page')
  same(contactIn(page('jane@shop.com'), 'shop.com', 1)?.score, 10, 'person on the home page')
})

// -- the queue, which is what the console shows as about to go out ----------

check('the queue shows nothing the rules would stop', () => {
  const rows = [
    {
      id: 'a',
      name: 'Alfa Plumbing',
      website: 'https://alfa.com',
      trade: 'plumber',
      email: 'tom@alfa.com',
      stage: 'audited',
      audit_score: 40,
    },
    {
      id: 'b',
      name: 'SRM Concrete',
      website: 'https://www.smyrnareadymix.com/',
      trade: 'concrete contractor',
      email: 'lsmith@smyrnareadymix.com',
      stage: 'audited',
      audit_score: 10,
    },
    {
      id: 'c',
      name: '007 Pest',
      website: 'https://007pest.com',
      trade: 'pest control',
      email: 'sales@007pest.com',
      stage: 'audited',
      audit_score: 5,
    },
    {
      id: 'd',
      name: 'Bayou Aggregates',
      website: 'https://bayouaggregates.com',
      trade: 'concrete contractor',
      email: 'kim@bayouaggregates.com',
      stage: 'audited',
      audit_score: 1,
    },
  ]
  const queue = queueFor({ candidates: rows, held: new Set(), messages: new Map(), sending: true })
  same(queue.length, 1, 'rows left in the queue')
  same(queue[0].id, 'a', 'the row left')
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
  for (const failure of failures) console.error(failure)
  console.error(`\n${failures.length} of ${cases.length} outreach exclusion checks failed`)
  process.exit(1)
}

console.log(`outreach exclusions: ${cases.length} checks passed`)
