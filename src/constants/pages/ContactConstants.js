import { MapPin } from 'lucide-react'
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
    eyebrow: 'Get in Touch',
    title: 'A plan and a price, before any work starts.',
    description:
      'Tell me about your Baytown or Houston-area business and which customers you want walking in. You usually get a reply within the hour, and nothing is charged to find out what it costs.',
  },

  aside: {
    eyebrow: 'Who Answers',
    heading: 'Call, text, or write it all out.',
    para: 'A new site, an old one that needs redoing, or a site someone else built and walked away from. Tell me what the business does and what has to change.',
  },

  place: {
    icon: MapPin,
    label: 'Location',
    value: COMPANY_LOCATION,
  },

  steps: [
    {
      title: 'First call',
      description:
        'You tell me what the business does and which customers you want more of. I ask what I need to price it, and say so if the work is not worth doing.',
    },
    {
      title: 'Plan and price',
      description:
        'What gets built, how long it takes, what it costs, and what happens after launch. In writing, before anything is charged.',
    },
    {
      title: 'Build and go live',
      description:
        'I build it, show you the work as it goes, and put it online. Most sites are live in two to four weeks.',
    },
  ],

  form: {
    heading: 'Tell me about the business',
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

  included: {
    eyebrow: "What's Included",
    headingLine: 'What comes',
    accentText: 'with every project.',
    lede: 'No add-on for the basics, and no invoice for a change. Nine things, every project.',
  },

  includedItems: [
    'Built from scratch, not a template',
    'Works on every device',
    'Hosting taken care of',
    'Updates and fixes without being asked',
    'Errors reported the moment they happen',
    'Fast pages, checked on Google’s own test',
    'Daily backups',
    'Changes any time, no charge',
    'A direct line, no ticket queue',
  ],
}

/* Branches on the build-time literal so the other site's copy is dropped from the bundle. */
export const CONTACT = IS_SECOND_SITE ? TAYLORWEBSITE_CONTACT : STUDIO_CONTACT
