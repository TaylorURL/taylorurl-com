import { HOME as TAYLORWEBSITE_HOME } from '../taylorwebsite/TaylorwebsiteHomeConstants.js'
import { IS_SECOND_SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'

const STUDIO_HOW_IT_WORKS_STEPS = [
  {
    step: '1',
    stage: 'You Start',
    title: 'Tell me what you need',
    description:
      'Send the form and say how you want to be reached. Tell me what the business does and what you need from a website. I usually reply within the hour.',
  },
  {
    step: '2',
    stage: 'I Build',
    title: 'I build it',
    description:
      'You get a plan and a price in writing before any work starts. Then I build it, and you see the site while it goes up.',
  },
  {
    step: '3',
    stage: 'I Launch',
    title: 'Go live',
    description:
      'The site goes live. Hosting, backups, monitoring, and changes whenever you need them stay with me, so you can get back to running the business.',
  },
]

/* Branches on the build-time literal so the other site's copy is dropped from the bundle. */
export const HOW_IT_WORKS_STEPS = IS_SECOND_SITE
  ? TAYLORWEBSITE_HOME.steps
  : STUDIO_HOW_IT_WORKS_STEPS

/** Shared by the home process card and `@views/Process` so both name the same steps and durations. */
export const PROCESS_TIMELINE = [
  { step: '01', title: 'First call', duration: 'Day 1' },
  { step: '02', title: 'Plan and price', duration: 'Day 2-3' },
  { step: '03', title: 'Design', duration: 'Week 1' },
  { step: '04', title: 'Build', duration: 'Week 2-3' },
  { step: '05', title: 'Review and launch', duration: 'Week 3-4' },
  { step: '06', title: 'After launch', duration: 'Ongoing' },
]
