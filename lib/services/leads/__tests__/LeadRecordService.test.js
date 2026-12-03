// Guards the check api/leads-admin.js uses to refuse mail to reserved domains, which would hard-bounce.
//   node lib/services/leads/__tests__/LeadRecordService.test.js

import { deliverable } from '../LeadRecordService.js'
import { cases, check, finish, same } from '../../../../scripts/harness/checks.js'
import { read } from '../../../../scripts/harness/files.js'

// RFC 2606 and RFC 6761 reserve these names and everything under them.
const RESERVED = [
  'someone@example.com',
  'someone@example.net',
  'someone@example.org',
  'someone@mail.example.com',
  'someone@deep.mail.example.org',
  'someone@anything.test',
  'someone@anything.invalid',
  'someone@anything.localhost',
  'someone@anything.example',
  'someone@test',
  'someone@invalid',
  'someone@localhost',
  'probe.one@example.com',
  'SOMEONE@EXAMPLE.COM',
  '  someone@example.com  ',
]

// Real domains that only look reserved; matching just the end of the name would drop them.
const REAL = [
  'trenton@taylorurl.com',
  'someone@notexample.com',
  'someone@example.company',
  'someone@examples.com',
  'someone@my-example.com',
  'someone@contest.co.uk',
  'someone@testing.com',
  'someone@invalidation.org',
  'someone@localhost.com',
  'someone@baytowngokarts.com',
]

check('every reserved domain is refused', () => {
  for (const address of RESERVED) {
    same(deliverable(address), false, `${address} is undeliverable`)
  }
})

check('a real address that merely looks reserved is kept', () => {
  for (const address of REAL) {
    same(deliverable(address), true, `${address} is deliverable`)
  }
})

check('an address that is not usable at all is not deliverable either', () => {
  for (const value of ['', '   ', 'not-an-address', 'a@b', null, undefined, 42, {}, []]) {
    same(deliverable(value), false, `${JSON.stringify(value)} is undeliverable`)
  }
})

check('the console refuses the send rather than discovering it at Resend', () => {
  const endpoint = read('api/leads-admin.js')

  same(
    endpoint.includes('deliverable'),
    true,
    'the endpoint asks whether an address can be reached'
  )

  // The guard must run before the letter is built, or the bounce happens first.
  const before = endpoint.slice(0, endpoint.indexOf('const letter = leadLetter('))
  same(before.includes('!deliverable(address)'), true, 'the guard stands before the letter')
})

await finish()

console.log(
  `lead deliverable: all ${cases.length} cases pass; ${RESERVED.length} reserved addresses are refused before anything is sent and ${REAL.length} real ones that resemble them are kept`
)
