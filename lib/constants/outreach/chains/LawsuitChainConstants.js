// Sorts ahead in the queue: the letter only matters while the defendant is
// still choosing who fixes the site.
import { defineChain, fromCode } from 'chainwork/core'
import {
  lawsuitFollowUpOpener,
  lawsuitOpener,
} from '../../../utils/outreach/openers/LawsuitOpenerUtility.js'
import { LAWSUIT_SOURCE } from '../../../utils/outreach/prospects/LawsuitUtility.js'
import { FOLLOW_UP_DAYS } from '../../../utils/outreach/sending/SendLimitUtility.js'

export default defineChain({
  id: 'lawsuit',
  // Recap label only; step names below are what is stored.
  name: 'Lawsuit',
  about:
    'Names the website accessibility suit filed against the business and offers the rebuild to WCAG 2.1 AA.',
  source: LAWSUIT_SOURCE,
  steps: [
    {
      at: 0,
      channel: 'email',
      name: 'Accessibility Lawsuit',
      about:
        'Names the website accessibility suit filed against the business and offers the rebuild to WCAG 2.1 AA.',
      // Rows missing the filing date are held, not sent.
      needs: ['case_filed_on'],
      letter: fromCode(lawsuitOpener),
      plain: true,
    },
    {
      at: FOLLOW_UP_DAYS,
      slug: 'follow-up',
      channel: 'email',
      name: 'Lawsuit Follow-Up',
      about:
        'Asks once more, two weeks on, whether the site still has to be brought up to standard.',
      letter: fromCode(lawsuitFollowUpOpener),
      plain: true,
      unsubscribeLink: false,
      styled: false,
    },
  ],
})
