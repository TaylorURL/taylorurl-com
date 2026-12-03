// Most families keep no copy of what was sent, so each is drawn here from a realistic
// sample. Every body comes from the code that sends it; nothing is retyped.

import { compose } from '../../../api/outreach/send.js'
import { variantById } from '../outreach/VariantUtility.js'
import { LAWSUIT_SOURCE } from '../outreach/prospects/LawsuitUtility.js'
import { confirmationBodies } from './MailMessageUtility.js'
import { notice } from '../../services/mail/NoticeService.js'
import { METHOD_LABELS, htmlBody, textBody } from '../../../api/contact.js'
import { replyNotice } from '../../../api/outreach/watch.js'
import { speedCheckNotice } from '../../../api/speed-check.js'
import { openArgs, purchaseNotice, purchaseOf } from '../../../api/stripe-webhook.js'
// Aliased: "prospect" also means an outreach sample in this file.
import { CLIENT as CLIENT_SIDE, PROSPECT as PROSPECT_SIDE } from './AudienceUtility.js'
import { renderIssueEmail } from './EmailTemplateUtility.js'
import { clientNotice, readNotification } from '../../services/mail/NotifyService.js'
import { overdueReminder } from './OverdueReminderUtility.js'
import { capturedIcon, iconGround } from '../../../src/utils/console/SiteIconUtility.js'

const SITE = 'https://www.taylorurl.com'

// One invented business across the page, so notices about it read as one story.
const PROSPECT = {
  name: 'Bayside Electrical',
  town: 'Baytown',
  trade: 'electrician',
  website: 'http://example.com/',
  audit_score: 61,
  site_kind: 'site',
  unsub_token: 'preview',
}

// A measured business as the pipeline holds one after PageSpeed answers; the plain
// letters read their seconds and causes from its report.
const PROSPECT_MEASURED = {
  ...PROSPECT,
  name: 'Harbor Point Pest Control',
  town: 'Highlands',
  trade: 'pest control',
  email: 'owner@example.com',
  website: 'https://www.example.com/',
  audit_score: 39,
  accessibility_score: 71,
  best_practices_score: 78,
  seo_score: 85,
  site_kind: 'own',
  audit_raw: {
    metrics: { largest_contentful_paint: { numeric: 13813 } },
    opportunities: [
      { id: 'unused-javascript', title: 'Reduce unused JavaScript', savings_ms: 760 },
      { id: 'redirects', title: 'Avoid multiple page redirects', savings_ms: 630 },
      { id: 'modern-image-formats', title: 'Serve images in next-gen formats', savings_ms: 400 },
    ],
  },
}

// Lawsuit-sourced prospects receive only the lawsuit chain.
const PROSPECT_SUED = {
  ...PROSPECT_MEASURED,
  name: 'Gulf Coast Dental',
  trade: 'dentist',
  source: LAWSUIT_SOURCE,
  case_name: 'Doe v. Gulf Coast Dental',
  case_court: 'District Court, S.D. Texas',
  case_filed_on: '2026-09-30',
}

const PLAIN_SAMPLES = {
  'outreach-intro': { id: 'slow-site-intro', row: PROSPECT_MEASURED },
  'outreach-intro-meeting': {
    id: 'slow-site-intro-meeting',
    row: PROSPECT_MEASURED,
    after: 'slow-site-intro',
  },
  'outreach-lawsuit': { id: 'slow-site-lawsuit', row: PROSPECT_SUED },
  'outreach-lawsuit-follow-up': {
    id: 'slow-site-lawsuit-follow-up',
    row: PROSPECT_SUED,
    after: 'slow-site-lawsuit',
  },
}

const ISSUE = {
  title: 'Three things that decide whether Google shows your business',
  preheader: 'The parts of a listing that move, and the parts that do not.',
  body: [
    {
      type: 'paragraph',
      text: 'Most of what decides whether a local business turns up in a search is settled before anyone writes a word of a website. Here are the three that matter most.',
    },
    { type: 'heading', level: 2, text: 'The listing has to say where you work' },
    {
      type: 'paragraph',
      text: 'A service area named town by town is read differently from one that names a county. The towns are what people type.',
    },
    // One block for each side, so the sample draws the two letters an issue
    // actually is rather than the same letter twice.
    {
      type: 'paragraph',
      audience: 'client',
      text: 'Your own listing is already set this way, and the console shows what it is bringing in.',
    },
    {
      type: 'paragraph',
      audience: 'prospect',
      text: 'A reading of your site takes about a minute and comes back with the same four grades Google files.',
    },
    { type: 'button', audience: 'prospect', text: 'Run the reading', href: `${SITE}/speed-check` },
  ],
}

const SUBSCRIBER = { unsub_token: 'preview', source: 'taylorurl' }

const SPEED_CHECK = {
  email: 'owner@example.com',
  site: PROSPECT.website,
  host: 'example.com',
  score: PROSPECT.audit_score,
  band: 'slow',
  suppressed: false,
}

// The matched case; the unmatched one is the same frame with business columns empty.
const REPLY = {
  from: 'owner@example.com',
  subject: 'Re: your website on a phone',
  body: 'We know it is slow. What would it cost to have it done properly, and how long does it take?',
}

// Every field filled, plus a referrer and no tags, the common case the reading must explain.
const ENQUIRY = {
  name: 'Dana Whitfield',
  email: 'dana@example.com',
  company: 'Bayside Karting',
  projectType: 'A new website',
  contactMethod: 'phone',
  phone: '555-0142',
  message:
    'We need somewhere people can see the track times and book a party without ringing us. Whatever you did for the go-kart place, that.',
  form: 'contact',
  path: '/contact',
  campaign: null,
  referrer: 'https://syndicatedsearch.goog/',
}

// A real client project, because client marks are badges that need the name beside them;
// a wordmark sample would test the case that never happens.
const CLIENT_HOST = 'baytowngokarts.com'

const CLIENT_PROJECT = {
  slug: 'speedway-146',
  name: 'Speedway 146',
  from_name: 'Speedway 146',
  from_address: 'notifications@taylorurl.com',
  reply_to: null,
  accent: '#c2410c',
  mark_url: capturedIcon(CLIENT_HOST),
  mark_ground: iconGround(CLIENT_HOST),
  site_url: `https://www.${CLIENT_HOST}`,
  link_label: 'Open The Booking Desk',
  footer_line: `Speedway 146 \u00b7 ${CLIENT_HOST}`,
}

const CLIENT_NOTIFICATION = {
  subject: 'A booking was paid for and never landed',
  severity: 'urgent',
  lines: [
    ['Booking', 'BK-4192'],
    ['Party', 'Whitfield, 8 drivers'],
    ['Session', 'Saturday 2:30 PM'],
    ['Taken', '$264.00'],
  ],
  body: 'The payment cleared and the slot was never written to the calendar, so the session is still showing as open to everybody else.',
  link: { url: `https://www.${CLIENT_HOST}/desk/bookings/BK-4192` },
}

// A real Stripe session run through the same readers as a live payment, so a change to
// either shows up here. With no quoted figure, a subscription opens at the floor price.
const PURCHASE_SESSION = {
  id: 'cs_live_a1B2c3D4e5F6g7H8',
  mode: 'subscription',
  customer: 'cus_SaMpLe00001',
  payment_intent: 'pi_SaMpLe00001',
  subscription: 'sub_SaMpLe00001',
  metadata: {
    business_name: PROSPECT_MEASURED.name,
    website: PROSPECT_MEASURED.website,
  },
}

// Carries every field the lead notice prints.
const LEAD = {
  name: 'Dana Whitfield',
  email: 'lead@example.com',
  phone: '(281) 555-0148',
  form: 'Quote request',
  campaign: 'pest-control-baytown',
}

// Fixed due date so the letter reads the same on any day.
const OVERDUE = {
  customer: { name: 'Dana Whitfield', email: 'owner@example.com', metadata: {} },
  invoices: [
    {
      number: 'EXAMPLE-0004',
      status: 'open',
      collection_method: 'send_invoice',
      amount_due: 9900,
      amount_remaining: 9900,
      due_date: 1790208000,
      hosted_invoice_url: 'https://pay.example.com/invoice/0004',
    },
  ],
  sites: ['example.com'],
}

// `keeps`: whether a send leaves a row, so the console can show who got one and when.
export const FAMILIES = [
  {
    slug: 'outreach-intro',
    label: 'Outreach, cold intro, email 1',
    system: 'outreach',
    from: 'The address held in outreach settings',
    keeps: true,
    note: 'The cold intro, day 0, for a business with an address and no draft coming. Names what was found about the business and asks for a reply.',
  },
  {
    slug: 'outreach-intro-meeting',
    label: 'Outreach, cold intro, email 2',
    system: 'outreach',
    from: 'The address held in outreach settings',
    keeps: true,
    note: 'The cold intro, day 14, threaded under the first, and the end of the chain. Points at the work and asks for a call. No unsubscribe line in the footer; the List-Unsubscribe header still goes with it.',
  },
  {
    slug: 'outreach-lawsuit',
    label: 'Outreach, lawsuit, email 1',
    system: 'outreach',
    from: 'The address held in outreach settings',
    keeps: true,
    note: 'The lawsuit chain, day 0, for a business found in a website accessibility suit. Names the suit and offers the rebuild to WCAG 2.1 AA.',
  },
  {
    slug: 'outreach-lawsuit-follow-up',
    label: 'Outreach, lawsuit, email 2',
    system: 'outreach',
    from: 'The address held in outreach settings',
    keeps: true,
    note: 'The lawsuit chain, day 14, threaded under the first, and the end of the chain.',
  },
  {
    slug: 'newsletter-client',
    label: 'Newsletter, the client copy',
    system: 'newsletter',
    from: 'TaylorURL <notes@taylorurl.com>',
    keeps: true,
    note: 'For somebody whose site the studio already runs. Carries the blocks written to that side.',
  },
  {
    slug: 'newsletter-prospect',
    label: 'Newsletter, the prospect copy',
    system: 'newsletter',
    from: 'TaylorURL <notes@taylorurl.com>',
    keeps: true,
    note: 'For everybody else on the list. The same issue, minus what only a client is owed.',
  },
  {
    slug: 'enquiry',
    label: 'Enquiry notice',
    system: 'enquiry',
    from: 'TaylorURL Website <website@taylorurl.com>',
    keeps: false,
    note: 'Sent to the studio when somebody fills in a form. Only where it came from is recorded, never what it said.',
  },
  {
    slug: 'speed-check-notice',
    label: 'Speed Check notice',
    system: 'enquiry',
    from: 'TaylorURL Website <website@taylorurl.com>',
    keeps: false,
    note: 'Sent to the studio when somebody leaves an address with a reading. The reading is kept against the check; the notice is not.',
  },
  {
    slug: 'purchase-notice',
    label: 'Purchase notice',
    system: 'purchase',
    from: 'TaylorURL Website <website@taylorurl.com>',
    keeps: false,
    note: 'Sent to the studio when a payment clears and a build opens, on the first delivery of the payment and no other. The project is kept; the notice is not.',
  },
  {
    slug: 'outreach-reply-notice',
    label: 'Outreach reply notice',
    system: 'outreach',
    from: 'TaylorURL Website <website@taylorurl.com>',
    keeps: false,
    note: 'Sent to the studio for every message the reply reader finds in the outreach mailbox, matched to a prospect or not. The reply itself is kept against the prospect.',
  },
  {
    slug: 'lead-notice',
    label: 'New lead notice',
    system: 'enquiry',
    from: 'TaylorURL Website <website@taylorurl.com>',
    keeps: false,
    note: 'Sent to the studio when a paid ad delivers a lead, carrying the form and the campaign that produced it. The lead is kept; the notice is not.',
  },
  {
    slug: 'confirmation',
    label: 'Signup confirmation',
    system: 'confirmation',
    from: 'TaylorURL <newsletter@taylorurl.com>',
    keeps: false,
    note: 'Sent by the signup endpoint to the address that has just asked to join the list.',
  },
  {
    slug: 'client-notification',
    label: 'Client project notification',
    system: 'notify',
    from: 'The project\u2019s own name, on notifications@taylorurl.com',
    keeps: true,
    note: 'Sent by a product the studio runs when it has something its owner cannot wait for an open tab to hear. Drawn in that product\u2019s own name, colour and mark, and recorded against the project rather than in the list beside this.',
  },
  {
    slug: 'overdue-reminder',
    label: 'Overdue invoice reminder',
    system: 'billing',
    from: 'Trenton Taylor <trenton@taylorurl.com>',
    keeps: true,
    note: 'Sent on Monday mornings to a client with an invoice a week or more past the day it was owed, and every Monday after until it is paid. One letter per client per Monday, recorded in billing_reminders. It names the site only where the site is offline over the invoice.',
  },
  {
    slug: 'account',
    label: 'Account mail',
    system: 'account',
    from: 'Held by Supabase',
    keeps: false,
    previewable: false,
    note: 'Sign-up confirmation, password reset and email change. The wording lives in the Supabase project rather than in this repository, so it cannot be drawn here.',
  },
]

/**
 * One family, rendered. Pass `track` to exercise the open counter a real send carries.
 * @param {string} slug Which family.
 * @param {{track?: string|null}} [options] The token a real send would carry.
 * @returns {{subject: string, html: string, text: string}|null} The message, or
 *   null for a family whose wording this repository does not hold.
 */
export function renderFamily(slug, { track = null } = {}) {
  if (PLAIN_SAMPLES[slug]) {
    const { id, row, after } = PLAIN_SAMPLES[slug]
    const letter = variantById(id)
    // A follow-up threads under the subject of the letter it follows.
    const prior = after
      ? { subject: compose(row, null, null, variantById(after)).subject }
      : (letter.step ?? 1) > 1
        ? { subject: 'example.com load time' }
        : null
    return compose(row, null, track, letter, { prior })
  }
  if (slug === 'newsletter-client' || slug === 'newsletter-prospect') {
    // One issue is two letters, so the side is named outright.
    const drawn = renderIssueEmail({
      issue: ISSUE,
      subscriber: SUBSCRIBER,
      unsubscribeEndpoint: `${SITE}/unsubscribe`,
      audience: slug === 'newsletter-client' ? CLIENT_SIDE : PROSPECT_SIDE,
    })
    return { subject: drawn.subject, html: drawn.html, text: drawn.text }
  }
  if (slug === 'enquiry') {
    return {
      subject: `Website enquiry from ${ENQUIRY.name} (${METHOD_LABELS[ENQUIRY.contactMethod]})`,
      html: htmlBody(ENQUIRY),
      text: textBody(ENQUIRY),
    }
  }
  if (slug === 'speed-check-notice') {
    const { subject, html, text } = speedCheckNotice(SPEED_CHECK)
    return { subject, html, text }
  }
  if (slug === 'purchase-notice') {
    const purchase = purchaseOf(
      PURCHASE_SESSION,
      openArgs(PURCHASE_SESSION, PROSPECT_MEASURED.email),
      {
        project: 'e4b1c07a-7d5f-4a1e-9f2c-8b60d3a5c114',
        brief: 'attached',
      }
    )
    const { subject, html, text } = purchaseNotice(purchase)
    return { subject, html, text }
  }
  if (slug === 'outreach-reply-notice') {
    const { subject, html, text } = replyNotice(REPLY, {
      name: PROSPECT.name,
      website: PROSPECT.website,
      stage: 'contacted',
    })
    return { subject, html, text }
  }
  if (slug === 'overdue-reminder') {
    const drawn = overdueReminder(OVERDUE)
    return { subject: drawn.subject, html: drawn.html, text: drawn.text }
  }
  if (slug === 'client-notification') {
    const { notification } = readNotification(CLIENT_NOTIFICATION, CLIENT_PROJECT)
    const drawn = clientNotice(CLIENT_PROJECT, notification)
    return { subject: drawn.subject, html: drawn.html, text: drawn.text }
  }
  if (slug === 'lead-notice') {
    const drawn = notice({
      label: 'Paid ad',
      subject: `${LEAD.name} asked for a quote`,
      rows: [
        ['Name', LEAD.name],
        ['Address', LEAD.email],
        ['Phone', LEAD.phone],
        ['Form', LEAD.form],
        ['Campaign', LEAD.campaign],
      ],
      replyTo: LEAD.email,
      link: { label: 'Open the Inbox', url: `${SITE}/console/inbox?view=enquiries` },
    })
    return { subject: drawn.subject, html: drawn.html, text: drawn.text }
  }
  if (slug === 'confirmation') {
    const drawn = confirmationBodies(
      `${SITE}/subscribe/confirm?token=preview`,
      `${SITE}/unsubscribe?token=preview`
    )
    return { subject: 'Confirm your subscription', html: drawn.html, text: drawn.text }
  }
  return null
}
