import { COMPANY_LOCATION } from '@constants/navigation/NavigationConstants'
import { CONTACT_PAGE as TAYLORWEBSITE_CONTACT } from '../taylorwebsite/TaylorwebsiteContactConstants.js'
import { IS_SECOND_SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'

/**
 * The studio copy keeps its exact wording: the page has been indexed for a year.
 * Field labels live in QuestionConstants so the page and the inbox read the same questions.
 */
const STUDIO_CONTACT = {
  seo: {
    title: 'Contact Trenton Taylor, Baytown Web Designer',
    description:
      'Tell a Baytown web designer what the business does and which customers you want. You usually get a reply within the hour, and a plan and a price before work.',
  },

  hero: {
    title: 'A plan and a price, before any work starts.',
    description:
      'Tell me about your Baytown or Houston-area business and which customers you want walking in. You usually get a reply within the hour, and nothing is charged to find out what it costs.',
  },

  place: {
    label: 'Location',
    value: COMPANY_LOCATION,
  },

  form: {
    confirmation:
      'Thanks. You usually get a reply within the hour, and a plan and a price before any work starts.',
    submit: 'Get My Plan and Price',
    shortMessage: 'A sentence about the business is enough to start.',
    placeholders: {
      email: 'you@yourbusiness.com',
      company: 'Your business name',
      message:
        'What the business does, what you want the site to do, and anything the current one gets wrong.',
    },
  },

  projectTypes: [
    { value: 'new-website', label: 'A Brand-New Website' },
    { value: 'redesign', label: 'Redo My Current Site' },
    { value: 'web-app', label: 'Online Booking or a Custom Tool' },
    { value: 'optimization', label: 'Make My Site Faster' },
    { value: 'maintenance', label: 'Take Over Hosting and Care' },
  ],
}

/* Branches on the build-time literal so the other site's copy is dropped from the bundle. */
export const CONTACT = IS_SECOND_SITE ? TAYLORWEBSITE_CONTACT : STUDIO_CONTACT
