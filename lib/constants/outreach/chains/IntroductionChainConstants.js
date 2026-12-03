// No source, so every business no other chain claims falls here. The id and
// family differ because both values are already stored; neither may change.
import { defineChain, fromCode } from 'chainwork/core'
import { introductionOpener } from '../../../utils/outreach/openers/IntroductionOpenerUtility.js'
import { meetingOpener } from '../../../utils/outreach/openers/MeetingOpenerUtility.js'
import { FOLLOW_UP_DAYS } from '../../../utils/outreach/sending/SendLimitUtility.js'

export default defineChain({
  id: 'intro',
  family: 'introduction',
  name: 'Introduction',
  about: 'Who is writing, what they do, where they do it, and nothing asked for.',
  source: null,
  steps: [
    {
      at: 0,
      channel: 'email',
      name: 'Introduction',
      about: 'Who is writing, what they do, where they do it, and nothing asked for.',
      letter: fromCode(introductionOpener),
      plain: true,
    },
    {
      at: FOLLOW_UP_DAYS,
      slug: 'meeting',
      channel: 'email',
      name: 'Meeting Ask',
      about:
        'Points at the work and asks for a half-hour call, or a visit where the business is local.',
      letter: fromCode(meetingOpener),
      plain: true,
      // The List-Unsubscribe header still goes: `deliver` adds it regardless.
      unsubscribeLink: false,
      styled: false,
    },
  ],
})
