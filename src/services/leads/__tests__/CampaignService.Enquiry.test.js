// What a delivered enquiry files about its arrival, and what its notice asks and says.
// CampaignService.test.js runs these and reports them.
import {
  campaignFrom,
  describeArrival,
  htmlBody,
  recordAttribution,
  referrerFrom,
  textBody,
} from '../../../../api/contact.js'
import { QUESTIONS } from '../../../../lib/constants/enquiries/QuestionConstants.js'
import { questionsFor } from '../../../../lib/utils/enquiries/QuestionUtility.js'
import { campaignUrl } from '../../../../lib/utils/mail/EmailTemplateUtility.js'
import { escapeHtml } from '../../../../lib/utils/mail/EscapeUtility.js'
import { check, same } from '../../../../scripts/harness/CheckRunnerService.js'
import { read } from '../../../../scripts/harness/FileReadService.js'
import { REFERRER, TOKEN } from '../../../../scripts/leads/ArrivalFixtureConstants.js'
import { CAMPAIGN_FIELDS } from '../CampaignService.js'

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

check('a body with no source files no campaign', () => {
  same(campaignFrom({ utm_medium: 'email' }), null, 'campaign')
  same(campaignFrom(null), null, 'from nothing')
  same(campaignFrom('newsletter'), null, 'from a string')
})

check('the inbox line names where a lead came from', () => {
  same(describeArrival({}), 'Direct', 'with nothing at all')
  const campaign = campaignFrom({
    utm_source: 'newsletter',
    utm_medium: 'email',
    utm_campaign: 'week-12',
    utm_content: TOKEN,
  })
  same(
    describeArrival({ campaign }),
    `newsletter / email / week-12 - tag ${TOKEN}`,
    'with a campaign'
  )
})

check('an untagged lead names the page it came in from', () => {
  // Most arrivals have no tags; the referrer keeps them from reading as Direct.
  same(describeArrival({ referrer: REFERRER }), REFERRER, 'with a referrer')
  same(describeArrival({ referrer: '' }), 'Direct', 'with neither')
  // Tags beat the referrer.
  const campaign = campaignFrom({ utm_source: 'newsletter' })
  same(describeArrival({ campaign, referrer: REFERRER }), 'newsletter', 'with both')
})

check('a referrer is taken only in the shape a referrer has', () => {
  same(referrerFrom(REFERRER), REFERRER, 'an address')
  same(referrerFrom('javascript:alert(1)'), '', 'a script')
  same(referrerFrom('Call 555-0142 about your domain'), '', 'a sentence')
  same(referrerFrom(undefined), '', 'nothing')
  same(referrerFrom(`https://example.com/${'a'.repeat(400)}`).length, 300, 'longer than its limit')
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
      campaign: campaignFrom({ utm_source: 'newsletter', utm_content: TOKEN }),
    },
    db
  )
  same(filed, true, 'filed')
  same(writes.length, 1, 'writes')
  same(writes[0].table, 'enquiry_attribution', 'table')
  same(writes[0].values.utm_content, TOKEN, 'content')
  same(writes[0].values.form, 'contact', 'form')
  // The row names no sender, so a leak exposes no one.
  const allowed = new Set(['form', 'path', ...CAMPAIGN_FIELDS])
  same(
    Object.keys(writes[0].values)
      .filter(key => !allowed.has(key))
      .join(', '),
    '',
    'fields filed beyond the campaign and the form'
  )
})

check('the page a visit came in from reaches the notice and not the table', async () => {
  // The table has no referrer column; it goes only to the inbox.
  const { db, writes } = fakeDb(() => ({ error: null }))
  await recordAttribution(
    { form: 'contact', path: '/contact', campaign: null, referrer: REFERRER },
    db
  )
  same(Object.keys(writes[0].values).includes('referrer'), false, 'filed')
  same(
    JSON.stringify(writes[0].values).includes('syndicatedsearch'),
    false,
    'filed under another name'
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
    // The enquiry is already delivered, so this failure is logged, not thrown.
    same(await recordAttribution({ form: 'contact', campaign: null }, db), false, 'filed')
    same(said.length, 1, 'lines logged')
    same(said[0].includes('permission denied'), true, `the reason survives: ${said[0]}`)
  } finally {
    console.error = spoke
  }
})

function enquiry(fields = {}) {
  return {
    name: 'Dana Whitfield',
    email: 'dana@example.com',
    company: 'Bayside Karting',
    projectType: 'A new website',
    contactMethod: 'phone',
    phone: '555-0142',
    message: 'We need somewhere people can book a party.',
    form: 'contact',
    path: '/contact',
    campaign: null,
    referrer: '',
    ...fields,
  }
}

check('every answer in the notice carries the question that produced it', () => {
  // Labels must match the form's actual question.
  const text = textBody(enquiry())
  const html = htmlBody(enquiry())
  const lines = text.split('\n')
  for (const question of Object.values(QUESTIONS.contact)) {
    same(
      lines.some(row => row.startsWith(question)),
      true,
      `the text half asks ${question}`
    )
    same(html.includes(`>${question}</td>`), true, `the laid-out half asks ${question}`)
  }
  same(text.includes('How should I get back to you? Phone call'), true, 'how to answer')
  same(text.includes('What the site has to do:'), true, 'the written answer has its question')
  same(text.includes('Message:'), false, 'a label that names no question')
})

check('the notice reads the form its enquiry came off', () => {
  const off = enquiry({ form: 'tools', company: '', projectType: 'Google Presence Check' })
  const text = textBody(off)
  // Tools never ask for a business name, so no empty row is shown.
  same(text.includes('What you need:'), true, 'the question the tool asked')
  same(text.includes('Business name:'), false, 'a question it never asked')
  same(text.includes('Which tool: Google Presence Check'), true, 'what the tool named itself')
  same(textBody(enquiry({ form: 'nonsense' })).includes('Business name:'), true, 'an older form')
})

check('the notice names an untagged arrival', () => {
  same(textBody(enquiry({ referrer: REFERRER })).includes(`Came from: ${REFERRER}`), true, 'source')
  same(textBody(enquiry()).includes('Came from: Direct'), true, 'with nothing to name')
  // A stranger's address is shown as plain text, not a link.
  same(htmlBody(enquiry({ referrer: REFERRER })).includes(`href="${REFERRER}`), false, 'as a link')
})

check('the written answer reaches the inbox exactly as it was typed', () => {
  // The sender's text is kept as written.
  const typed = 'we we need a a site\n\n  that that books partys  '
  const carried = enquiry({ message: typed })
  same(textBody(carried).endsWith(typed), true, `the text half:\n${textBody(carried)}`)
  same(htmlBody(carried).includes(escapeHtml(typed)), true, 'the laid-out half')
})

check('a form renders its labels from the questions the notice reports', () => {
  // Form labels and the notice read from one shared set so they cannot drift.
  const views = [
    'src/views/companies/ContactView.jsx',
    'src/views/tools/parts/ToolEnquiry.jsx',
    'src/views/start/StartView.jsx',
    'src/components/conversion/ContactMethodChoice.jsx',
  ]
  let found = 0
  for (const path of views) {
    const source = read(path)
    for (const [, , inner] of source.matchAll(/<(label|legend)\b[^>]*>([\s\S]*?)<\/\1>/g)) {
      const said = inner.trim()
      // Choice tiles wrap their own radio, so they are not field labels.
      if (said.includes('<')) continue
      found += 1
      const shared = /^\{(ASKED|REPLY_QUESTIONS)\.\w+\}$/.test(said)
      // The Start page's website question has no field, so its label is one shared constant.
      const alone = said.match(/^\{([A-Z][A-Z_]*)\}$/)
      const rides = alone ? source.includes(`\${${alone[1]}}:`) : false
      same(shared || rides, true, `${path}: ${said}`)
    }
  }
  same(found, 19, 'labels read')
  same(questionsFor('contact').message, 'What the site has to do', 'the contact page still asks it')
})

check('a newsletter link is still tagged, and one already tagged is left alone', () => {
  const site = 'https://www.taylorurl.com'
  const tagged = campaignUrl(`${site}/blog`, 'week-12', site)
  same(tagged.includes('utm_source=newsletter'), true, 'source')
  same(tagged.includes('utm_campaign=week-12'), true, 'campaign')
  const already = `${site}/blog?utm_source=partner`
  same(campaignUrl(already, 'week-12', site), already, 'a link that was already tagged')
  const away = 'https://elsewhere.example/x'
  same(campaignUrl(away, 'week-12', site), away, 'another host')
})

check('every enquiry form names itself', () => {
  // An unnamed form would be counted as the contact page.
  const views = [
    'src/views/companies/ContactView.jsx',
    'src/views/tools/parts/ToolEnquiry.jsx',
    'src/views/start/StartView.jsx',
  ]
  let found = 0
  for (const path of views) {
    const source = read(path)
    for (const at of source.matchAll(/submitEnquiry\(/g)) {
      found += 1
      const call = source.slice(at.index, at.index + 260)
      same(/\bform:\s*'(contact|start|tools)'/.test(call), true, `${path} names its form`)
    }
  }
  same(found, views.length, 'call sites')
})
