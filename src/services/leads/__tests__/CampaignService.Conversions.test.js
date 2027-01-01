// What a lead, a call and a page view report to Google and Meta.
// CampaignService.test.js runs these and reports them.
import { SITE } from '../../../../lib/constants/site/CurrentSiteConstants.js'
import { check, same } from '../../../../scripts/harness/CheckRunnerService.js'
import { TAGGED_SEARCH, TOKEN } from '../../../../scripts/leads/ArrivalFixtureConstants.js'
import { campaignIn } from '../CampaignService.js'
import {
  ADS_EVENT,
  CALL_EVENT,
  LEAD_EVENT,
  PIXEL_CALL_EVENT,
  PIXEL_LEAD_EVENT,
  adsSendTo,
  e164,
  identityOf,
  recordCall,
  recordLead,
  recordPageView,
} from '../ConversionService.js'

check('the lead event carries the held campaign', () => {
  const fired = []
  const params = recordLead('start', {
    held: campaignIn(TAGGED_SEARCH),
    tag: (...args) => fired.push(args),
  })
  same(fired[0][0], 'event', 'call kind')
  same(fired[0][1], LEAD_EVENT, 'event name')
  same(fired[0][2].form, 'start', 'form')
  same(fired[0][2].campaign_source, 'newsletter', 'source')
  same(fired[0][2].campaign_content, TOKEN, 'content')
  same(params.campaign_name, 'week-12', 'campaign name')
})

check('an untagged visitor still reports the lead', () => {
  const fired = []
  recordLead('contact', { held: null, tag: (...args) => fired.push(args) })
  same(fired[0][1], LEAD_EVENT, 'event name')
  same(fired[0][2].campaign_source, '', 'source')
})

check('the lead is reported to the pixel as one of its standard events', () => {
  const fired = []
  recordLead('start', {
    held: campaignIn(TAGGED_SEARCH),
    tag: undefined,
    pixel: (...args) => fired.push(args),
  })
  same(fired.length, 1, 'events')
  same(fired[0][0], 'track', 'call kind')
  same(fired[0][1], PIXEL_LEAD_EVENT, 'event name')
  same(fired[0][2].content_name, 'start', 'form')
  // Meta matches by its own click ID, so the campaign goes only to Google.
  same(Object.keys(fired[0][2]).join(', '), 'content_name', 'parameters')
})

check('a page where neither tag loaded reports nothing and does not raise', () => {
  same(recordLead('contact', { held: null, tag: undefined, pixel: undefined }), null, 'reported')
})

check('a navigation after the first is reported to the pixel', () => {
  const fired = []
  same(recordPageView({ pixel: (...args) => fired.push(args) }), true, 'reported')
  same(fired.length, 1, 'events')
  same(fired[0][0], 'track', 'call kind')
  same(fired[0][1], 'PageView', 'event name')
  same(recordPageView({ pixel: undefined }), false, 'with no pixel on the page')
})

check('the ad account is told beside the property, naming one action', () => {
  const fired = []
  recordLead('contact', { held: null, tag: (...args) => fired.push(args) })
  const ads = fired.filter(call => call[1] === ADS_EVENT)
  same(ads.length, 1, 'conversions')
  same(ads[0][2].send_to, SITE.adsLeadSendTo, 'action')
  // Analytics first, so a refused Ads call cannot lose it.
  same(fired[0][1], LEAD_EVENT, 'first event')
  // The account reads `send_to` and has no column for the campaign fields.
  same(Object.keys(ads[0][2]).join(', '), 'send_to', 'parameters')
})

check('every form is filed against the one lead action', () => {
  for (const form of ['contact', 'start', 'tools']) {
    same(adsSendTo(form), SITE.adsLeadSendTo, `${form} action`)
  }
})

check('a site with no ad account is told nothing', () => {
  const fired = []
  const none = { adsLeadSendTo: null, adsCallSendTo: null }
  recordLead('contact', { held: null, site: none, tag: (...args) => fired.push(args) })
  recordCall('nav', { held: null, site: none, tag: (...args) => fired.push(args) })
  same(fired.filter(call => call[1] === ADS_EVENT).length, 0, 'conversions')
  same(adsSendTo('contact', none), null, 'lead action')
})

check('every action names the one account', () => {
  const account = `${SITE.adsId}/`
  for (const [what, sendTo] of Object.entries({
    lead: SITE.adsLeadSendTo,
    call: SITE.adsCallSendTo,
  })) {
    same(sendTo.startsWith(account), true, `${what} account`)
    same(sendTo.slice(account.length).length > 0, true, `${what} label`)
  }
})

check('a tap on the number is its own event, not a lead', () => {
  const fired = []
  const pixeled = []
  same(
    recordCall('nav', {
      held: campaignIn(TAGGED_SEARCH),
      tag: (...args) => fired.push(args),
      pixel: (...args) => pixeled.push(args),
    }),
    true,
    'reported'
  )
  same(fired[0][1], CALL_EVENT, 'event name')
  same(fired[0][2].where, 'nav', 'place')
  same(fired[0][2].campaign_content, TOKEN, 'content')
  same(fired[0][2].form, undefined, 'form')
  same(fired[1][2].send_to, SITE.adsCallSendTo, 'action')
  same(pixeled[0][1], PIXEL_CALL_EVENT, 'pixel event name')
  same(recordCall('nav', { tag: undefined, pixel: undefined }), false, 'with no tag on the page')
})

check('who converted is set before the conversion, and only where a form holds it', () => {
  const fired = []
  recordLead('contact', {
    held: null,
    person: { name: 'Ada Lovelace', email: ' ADA@Example.COM ', phone: '(936) 391-1956' },
    tag: (...args) => fired.push(args),
  })
  const set = fired.findIndex(call => call[0] === 'set')
  same(set > -1, true, 'identity')
  same(set < fired.findIndex(call => call[1] === ADS_EVENT), true, 'set before the conversion')
  same(fired[set][1], 'user_data', 'what is set')
  same(fired[set][2].email, 'ada@example.com', 'email')
  same(fired[set][2].phone_number, '+19363911956', 'phone')
  same(fired[set][2].address.last_name, 'Lovelace', 'surname')

  const without = []
  recordLead('contact', { held: null, tag: (...args) => without.push(args) })
  same(without.filter(call => call[0] === 'set').length, 0, 'identity with nothing to send')
})

check('an identity carries only the fields a form actually holds', () => {
  // The checkout has a business name, not a person's, so no name is sent.
  same(identityOf({ email: 'a@b.com' }).address, undefined, 'address')
  same(identityOf({ email: 'a@b.com' }).phone_number, undefined, 'phone')
  same(identityOf({ name: 'Ada', email: 'a@b.com' }).address, undefined, 'a single name')
  same(identityOf({ phone: '9363911956' }), null, 'with no email')
  same(identityOf(null), null, 'with no person at all')
})

check('a number Google could not read is left out rather than guessed at', () => {
  same(e164('936-391-1956'), '+19363911956', 'ten digits')
  same(e164('+1 (936) 391-1956'), '+19363911956', 'eleven beginning with a one')
  for (const wrong of ['', '  ', '5551234', '+44 20 7946 0958', 'call me', null, undefined]) {
    same(e164(wrong), null, `from ${JSON.stringify(wrong)}`)
  }
})
