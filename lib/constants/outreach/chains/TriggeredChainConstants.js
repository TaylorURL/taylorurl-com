// `needs: ['fault_says']` holds a letter once the fault is fixed and the row
// cleared, so nothing is sent about a problem that is gone. The broken-site
// call step goes to the phone desk (DeskStepUtility.js), since an owner with a
// dead site may not be reading that inbox.
import { defineChain, fromCode } from 'chainwork/core'
import {
  againLastOpener,
  againOpener,
  brokenSiteAgainOpener,
  brokenSiteLastOpener,
  brokenSiteOpener,
  builderAgainOpener,
  builderLastOpener,
  builderOpener,
  growingAgainOpener,
  growingOpener,
  listingAgainOpener,
  listingLastOpener,
  listingOpener,
  partnerAgainOpener,
  partnerLastOpener,
  partnerOpener,
} from '../../../utils/outreach/openers/FaultOpenerUtility.js'

const faultFixed = row => !row?.fault_says

const letter = (open, rest = {}) => ({
  channel: 'email',
  letter: fromCode(open),
  plain: true,
  ...rest,
})

const last = open => letter(open, { unsubscribeLink: false })

export const brokenSite = defineChain({
  id: 'broken-site',
  name: 'Broken site',
  about: 'The certificate has expired, the home page errors, or the domain is about to lapse.',
  source: 'broken-site',
  exits: [faultFixed],
  steps: [
    { at: 0, ...letter(brokenSiteOpener), needs: ['fault_says'] },
    { at: 3, slug: 'call', channel: 'call' },
    { at: 7, slug: 'again', ...letter(brokenSiteAgainOpener) },
    { at: 14, slug: 'last', ...last(brokenSiteLastOpener) },
  ],
})

export const listing = defineChain({
  id: 'listing',
  name: 'Listing',
  about: 'The Google listing has no site, no photographs or no reviews on it.',
  source: 'listing',
  exits: [faultFixed],
  steps: [
    { at: 0, ...letter(listingOpener), needs: ['fault_says'] },
    { at: 7, slug: 'again', ...letter(listingAgainOpener) },
    { at: 18, slug: 'last', ...last(listingLastOpener) },
  ],
})

export const builder = defineChain({
  id: 'builder',
  name: 'Site builder',
  about: 'The site is on a builder the business has outgrown.',
  source: 'builder',
  exits: [faultFixed],
  steps: [
    { at: 0, ...letter(builderOpener), needs: ['fault_says'] },
    { at: 7, slug: 'again', ...letter(builderAgainOpener) },
    { at: 21, slug: 'last', ...last(builderLastOpener) },
  ],
})

export const growing = defineChain({
  id: 'growing',
  name: 'Growing',
  about: 'The business has gained a run of Google reviews since it was first looked at.',
  source: 'growing',
  steps: [
    { at: 0, ...letter(growingOpener), needs: ['fault_says'] },
    { at: 12, slug: 'again', ...last(growingAgainOpener) },
  ],
})

export const reactivation = defineChain({
  id: 'again',
  name: 'Asked again',
  about: 'A business put aside or written to months ago, asked once more.',
  source: 'reactivation',
  steps: [
    { at: 0, ...letter(againOpener) },
    { at: 14, slug: 'last', ...last(againLastOpener) },
  ],
})

export const partner = defineChain({
  id: 'partner',
  name: 'Partner',
  about:
    'An accountant, broker, agent or sign shop who talks to the same businesses, asked for a working relationship rather than sold to.',
  source: 'partner',
  steps: [
    { at: 0, ...letter(partnerOpener) },
    { at: 8, slug: 'again', ...letter(partnerAgainOpener) },
    { at: 20, slug: 'last', ...last(partnerLastOpener) },
  ],
})

// Order sets the console's letter order; append new chains, never insert.
export const TRIGGERED = Object.freeze([
  brokenSite,
  listing,
  builder,
  growing,
  reactivation,
  partner,
])
