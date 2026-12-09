// Guards that every lead source in SOURCES is written to the table the console reads; a source that writes nothing fails silently.
//   npm run check:lead-spine

import { MOMENTS, SOURCES, SPINE, ownAddress, phoneDigits } from '../LeadSpineService.js'
import { cases, check, finish, same } from '../../../../scripts/harness/checks.js'
import { read } from '../../../../scripts/harness/files.js'

const ADMIN = 'api/leads-admin.js'
const CONSOLE = 'src/views/console/pages/inbox/InboxView.jsx'

// Listed by hand, not discovered, so a deleted write cannot drop out of the check unnoticed.
const DOORS = [
  ['contact', 'api/contact.js', 'SOURCES.contact'],
  ['tools', 'api/contact.js', 'SOURCES.tools'],
  ['speed-check', 'api/speed-check.js', 'SOURCES.speedCheck'],
  ['ad', 'api/ad-lead.js', 'SOURCES.ad'],
]

// No longer written, but their rows remain and the console still filters on them.
const CLOSED = new Set(['configurator', 'payment', 'call'])

check('every door the constant names is one this file accounts for', () => {
  // Asserted, not derived: a derived list would silently skip a source nothing writes.
  const wired = new Set(DOORS.map(([source]) => source))
  for (const source of Object.values(SOURCES)) {
    same(
      wired.has(source) || CLOSED.has(source),
      true,
      `the door "${source}" is named in SOURCES but nothing here writes it`
    )
  }
})

for (const [source, file, constant] of DOORS) {
  check(`the ${source} door writes a lead`, () => {
    const text = read(file)
    same(text.includes('keepLead'), true, `${file} does not call keepLead`)
    same(text.includes(constant), true, `${file} does not name ${constant}`)
  })
}

check('the console reads the table every door writes to', () => {
  const admin = read(ADMIN)
  same(
    admin.includes("from '../lib/services/leads/LeadSpineService.js'"),
    true,
    `${ADMIN} does not read the spine`
  )
  same(admin.includes(`.from(SPINE)`), true, `${ADMIN} does not select from the spine`)
  same(SPINE, 'leads', 'the spine is the leads table')
})

check('the console names every door it can be shown', () => {
  const page = read(CONSOLE)
  // Old call logs stay in the table, but the endpoint keeps them out of the Inbox.
  const shown = Object.values(SOURCES).filter(source => source !== SOURCES.call)
  for (const source of shown) {
    same(page.includes(`'${source}'`), true, `the console has no name for the "${source}" door`)
  }
})

check('a moment is stamped by whoever watches it happen', () => {
  const watchers = [
    ['api/contact.js', 'enquired'],
    ['api/stripe-webhook.js', 'bought'],
  ]
  for (const [file, moment] of watchers) {
    const text = read(file)
    same(Boolean(MOMENTS[moment]), true, `"${moment}" is not a moment a lead can reach`)
    same(text.includes(`markSpineLead('${moment}'`), true, `${file} does not stamp ${moment}`)
  }
})

check('the studio does not appear in its own lead list', () => {
  same(ownAddress('someone@taylorurl.com'), true, 'the studio address is the studio')
  same(ownAddress('someone@baytownwebdevelopment.com'), true, 'a studio domain is the studio')
  same(ownAddress('mail.taylorurl.com'), false, 'a domain without an address is not one')
  same(ownAddress('someone@example.com'), false, 'a stranger is not the studio')
  // The leading dot stops any domain that merely ends in taylorurl.com from counting as the studio.
  same(ownAddress('someone@taylorurl.com.example'), false, 'a domain that merely ends alike')
})

check('one person written two ways is one lead', () => {
  // A typed number and an E.164 number must land on one row, or a callback opens a duplicate lead.
  same(phoneDigits('+18327755485'), '8327755485', 'an E.164 number')
  same(phoneDigits('(832) 775-5485'), '8327755485', 'the same number as a person writes it')
  same(phoneDigits('832-775-5485'), '8327755485', 'the same number with dashes')
  same(phoneDigits('5485'), null, 'too few digits to be a number')
  same(phoneDigits(null), null, 'nothing is not a number')
})

const { enquiryText, inInbox } = await import('../../../../api/leads-admin.js')

check('an enquiry with no note shows the answers it gave', () => {
  const brief = [
    { label: 'Business Type', value: 'Electrical' },
    { label: 'How It Should Feel', value: 'Not chosen' },
    { label: 'Sites to Look At', value: 'None given' },
    { label: 'Tools in Use', value: 'None checked' },
  ]
  same(enquiryText({ note: null, brief }), 'Business Type: Electrical', 'the answered question')
  same(enquiryText({ note: 'Need a site', brief }), 'Need a site', 'a note comes first')
  same(enquiryText({ note: null, brief: [brief[1]] }), null, 'nothing answered is nothing to show')
})

check('only people who wrote in are in the Inbox', () => {
  same(inInbox({ source: SOURCES.contact, note: 'Need a site' }), true, 'a contact form')
  same(inInbox({ source: SOURCES.call, note: 'Left a voicemail' }), false, 'a call log')
})

await finish()

console.log(
  `lead spine: all ${cases.length} cases pass; ${DOORS.length} doors write to ${SPINE}, ` +
    `the console reads it, and the studio's own address is not a lead`
)
