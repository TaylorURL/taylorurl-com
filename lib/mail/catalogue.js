/**
 * Every message the studio sends, and the sample each one is drawn from.
 *
 * Most of what leaves this site keeps nothing of what it sent. An outreach
 * draft is stored whole and the newsletter stores the issue and renders the
 * letter again from it; the enquiry notice, the two notices the studio sends
 * itself and the signup confirmation exist nowhere but in the inbox they
 * landed in. A console that listed only what a table holds would say the
 * studio sends one kind of message.
 *
 * So a family that keeps no history is still a message that can be looked at,
 * drawn here from a sample rather than from a row. The sample is a real
 * business off the sourcing list and a real issue's worth of blocks, because a
 * frame checked against a placeholder is a frame checked against nothing: the
 * lines that break are the long trade name and the heading that runs to two
 * lines, and a placeholder has neither.
 *
 * Every body is rendered by the code that sends it. Nothing here retypes a
 * message, so a sample that looks right is the message being right.
 */

import { compose } from '../../api/outreach/send.js'
import { confirmationBodies } from './message.js'
import { METHOD_LABELS, htmlBody, textBody } from '../../api/contact.js'
import { replyNotice } from '../../api/outreach/watch.js'
import { speedCheckNotice } from '../../api/speed-check.js'
// Aliased because the samples below are prospects in the outreach sense, and
// these two are the sides of the mailing list.
import { CLIENT as CLIENT_SIDE, PROSPECT as PROSPECT_SIDE } from './audience.js'
import { renderIssueEmail } from '../../src/app/utils/emailTemplate.js'

const SITE = 'https://www.taylorurl.com'

// The capture recipe `lib/outreach/shot.js` uses, called directly rather than
// through the send job: the job stores its captures against a prospect row and
// a sample has no prospect. The frame draws the same picture either way.
const CAPTURE = 'https://image.thum.io/get/width/800/crop/750/wait/10/'

// One invented business across the whole page, so the reading, the capture and
// the business named in it are one business rather than three.
const PROSPECT = {
  name: 'Bayside Electrical',
  town: 'Baytown',
  trade: 'electrician',
  website: 'http://example.com/',
  audit_score: 61,
  site_kind: 'site',
  unsub_token: 'preview',
}

// A prospect whose listing points at a platform takes the other opener, so the
// second cold message is a different letter rather than the same one twice.
const PROSPECT_NO_SITE = {
  ...PROSPECT,
  name: 'Northside Lawn Care',
  town: 'Highlands',
  trade: 'lawn care',
  website: null,
  audit_score: null,
  site_kind: 'social',
}

// An issue with the blocks a real one is written from. The bio sits in the
// footer, which draws the same way whatever the body holds.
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

// The same business again, this time having run the reading themselves. One
// business across the page is what makes two notices about the same site read
// as two notices rather than as two samples.
const SPEED_CHECK = {
  email: 'owner@example.com',
  site: PROSPECT.website,
  host: 'example.com',
  score: PROSPECT.audit_score,
  band: 'slow',
  suppressed: false,
}

// A reply as the mailbox hands one over, from a prospect the pipeline has
// written to. The unmatched case draws the same frame with the business
// columns empty, so the matched one is the sample worth keeping.
const REPLY = {
  from: 'owner@example.com',
  subject: 'Re: your website on a phone',
  body: 'We know it is slow. What would it cost to have it done properly, and how long does it take?',
}

// An enquiry with every field a form can carry filled, since the notice lays
// out whichever of them arrived and the empty ones are the easy case.
const ENQUIRY = {
  name: 'Dana Whitfield',
  email: 'dana@example.com',
  company: 'Bayside Karting',
  projectType: 'A new website',
  contactMethod: 'phone',
  phone: '555-0142',
  message:
    'We need somewhere people can see the track times and book a party without ringing us. Whatever you did for the go-kart place, that.',
  form: 'start',
  path: '/start',
  campaign: null,
}

/**
 * The families, in the order a reader meets them.
 *
 * `keeps` says whether a send of this kind leaves a row behind, which is what
 * decides whether the console can show who received one and when. A family
 * that keeps nothing is not a gap in the list; it is a fact about that family,
 * and the console says so rather than leaving it out.
 */
export const FAMILIES = [
  {
    slug: 'outreach-speed',
    label: 'Outreach, the speed reading',
    system: 'outreach',
    from: 'The address held in outreach settings',
    keeps: true,
    note: 'Sent one at a time to a business whose site scored poorly on mobile.',
  },
  {
    slug: 'outreach-no-site',
    label: 'Outreach, no site of its own',
    system: 'outreach',
    from: 'The address held in outreach settings',
    keeps: true,
    note: 'For a business whose listing points at somebody else’s platform.',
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
    slug: 'outreach-reply-notice',
    label: 'Outreach reply notice',
    system: 'outreach',
    from: 'TaylorURL Website <website@taylorurl.com>',
    keeps: false,
    note: 'Sent to the studio for every message the reply reader finds in the outreach mailbox, matched to a prospect or not. The reply itself is kept against the prospect.',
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
 * One family, rendered.
 *
 * A cold message carries its capture behind an open counter keyed on the
 * message's own token, so a sample rendered without one is a sample that never
 * exercises the counter. `track` supplies it, which is what lets the disarming
 * be checked against the shape a stored message actually has.
 *
 * @param {string} slug Which family.
 * @param {{track?: string|null}} [options] The token a real send would carry.
 * @returns {{subject: string, html: string, text: string}|null} The message, or
 *   null for a family whose wording this repository does not hold.
 */
export function renderFamily(slug, { track = null } = {}) {
  if (slug === 'outreach-speed') {
    return compose(PROSPECT, `${CAPTURE}${PROSPECT.website}`, track)
  }
  if (slug === 'outreach-no-site') {
    return compose(PROSPECT_NO_SITE, null, track)
  }
  if (slug === 'newsletter-client' || slug === 'newsletter-prospect') {
    // One issue is two letters. The side is named outright rather than taken
    // from a sample subscriber, so both are reachable from one sample.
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
  if (slug === 'outreach-reply-notice') {
    const { subject, html, text } = replyNotice(REPLY, {
      name: PROSPECT.name,
      website: PROSPECT.website,
      stage: 'contacted',
    })
    return { subject, html, text }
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
