/**
 * `projectTypes` have their own values so the inbox can tell this site's enquiries from the studio's.
 * `place` shows the reach, not a town, because this site has no address.
 */
export const CONTACT_PAGE = {
  seo: {
    title: 'Contact a Software Engineer',
    description:
      'Tell me what the work is and what it has to do. You usually get a reply within the hour, and a scope and a price in writing before anything starts.',
  },

  hero: {
    title: 'A scope and a price, before any work starts.',
    description:
      'Tell me what you need built, what your tracking is getting wrong, or who you want to reach. You usually get a reply within the hour, and nothing is charged to find out what it costs.',
  },

  place: {
    label: 'Coverage',
    value: 'Companies anywhere',
  },

  form: {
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
}
