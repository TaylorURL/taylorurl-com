/**
 * `projectTypes` have their own values so the inbox can tell this site's enquiries from the studio's.
 * `place` shows the reach, not a town, because this site has no address.
 */
import { Globe } from 'lucide-react'

export const CONTACT_PAGE = {
  seo: {
    title: 'Contact a Software Engineer',
    description:
      'Tell me what the work is and what it has to do. You usually get a reply within the hour, and a scope and a price in writing before anything starts.',
  },

  hero: {
    eyebrow: 'Get in Touch',
    title: 'A scope and a price, before any work starts.',
    description:
      'Tell me what you need built, what your tracking is getting wrong, or who you want to reach. You usually get a reply within the hour, and nothing is charged to find out what it costs.',
  },

  aside: {
    eyebrow: 'Who Answers',
    heading: 'Scoped, built, and handed over in your name.',
    para: 'A system to build, tracking that reports the wrong number, or outbound nobody at your company has time to run. Tell me what the work is and what it has to do when it is done.',
  },

  place: {
    icon: Globe,
    label: 'Coverage',
    value: 'Companies anywhere',
  },

  steps: [
    {
      title: 'First call',
      description:
        'You tell me what the work is and what it has to do. I ask what I need to scope it, and say so if the work is not worth doing.',
    },
    {
      title: 'Scope and price',
      description:
        'What gets built, how long it takes, what it costs, and what is not included. In writing, before anything is charged.',
    },
    {
      title: 'The work',
      description:
        'I do it, show you where it stands as it goes, and hand it over in your name. A small job runs a week or two, a full build six to twelve.',
    },
  ],

  form: {
    heading: 'Tell me about the work',
    confirmation:
      'Thanks. You usually get a reply within the hour, and a scope and a price before any work starts.',
    submit: 'Get a Scope and a Price',
    shortMessage: 'A sentence about what you need is enough to start.',
    placeholders: {
      email: 'you@yourcompany.com',
      company: 'Your company name',
      message:
        'What your company does, what you need built or fixed, and anything you have already tried.',
    },
  },

  projectTypes: [
    { value: 'software', label: 'Custom Software or an Integration' },
    { value: 'tracking', label: 'Conversion Tracking That Is Wrong' },
    { value: 'outbound', label: 'Outbound Email' },
    { value: 'other', label: 'Something Else' },
  ],

  included: {
    eyebrow: 'How the Work Runs',
    headingLine: 'What holds',
    accentText: 'on every job.',
    lede: 'The same nine, whichever of the three you buy and whatever it costs.',
  },

  includedItems: [
    'A scope and a price in writing',
    'A finish date agreed before work starts',
    'What is not included, named up front',
    'A direct line, no ticket queue',
    'Repositories and accounts in your name',
    'A written account of what was done',
    'Replies usually inside the hour',
    'No retainer and no term to sign',
    'A straight answer when the work is not worth doing',
  ],
}
