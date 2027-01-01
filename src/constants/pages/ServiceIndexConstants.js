/** How a service is paid for, in the order the services page explains them. */
export const PAID_BY = {
  build: { label: 'In the Build', means: 'One fee, paid once, before work begins.' },
  monthly: {
    label: 'In the Monthly',
    means: 'One fee a month while the site is up. One change or ten, it’s the same. Stop any time.',
  },
  own: {
    label: 'Priced on Its Own',
    means: 'A separate project. You get a plan and a price before I start.',
  },
}

/** What comes with every site, whichever services are on it. */
export const ALWAYS_IN = [
  'Works on every phone',
  'Built for Google to read',
  'Backed up and kept secure',
  'Domain set up for you',
  'Changes any time, no fee',
  'Quick page loads',
]

/**
 * The services page, grouped by what the owner is after. `site` is the client shown beside a group,
 * and `said` is how an owner asks for the service.
 */
export const SERVICE_GROUPS = [
  {
    title: 'More customers',
    lead: 'So people near you find the business and trust what they see.',
    site: 'southeastarbor.com',
    services: [
      {
        slug: 'new-website',
        said: 'I need a website.',
        does: 'Designed and written around what you sell.',
        paid: 'build',
      },
      {
        slug: 'redesign',
        said: 'Mine looks ten years old.',
        does: 'Rebuilt from the ground up. Your old page addresses keep working.',
        paid: 'build',
      },
      {
        slug: 'seo',
        said: 'Get me found on Google.',
        does: 'Monthly work on how you show up when people search.',
        paid: 'monthly',
      },
      {
        slug: 'ad-tracking',
        said: 'Which ad made the phone ring?',
        does: 'See which ad or search your leads came from.',
        paid: 'build',
      },
    ],
  },
  {
    title: 'More of them paying',
    lead: 'So nobody has to wait until you’re open to give you money.',
    site: 'baytowngokarts.com',
    services: [
      {
        slug: 'online-tools',
        said: 'Let people book and pay.',
        does: 'Appointments, orders and payment, taken on the site.',
        paid: 'build',
      },
      {
        slug: 'business-email',
        said: 'I want email at my business name.',
        does: 'Set up with the site. The email provider bills you for the mailboxes.',
        paid: 'build',
      },
      {
        slug: 'care',
        said: 'Keep it running for me.',
        does: 'Hosting, backups, security, and changes to what’s on the page.',
        paid: 'monthly',
      },
    ],
  },
  {
    title: 'More hours back',
    lead: 'So the office stops doing by hand what software can do.',
    site: 'smyrnatools.com',
    caption: 'Smyrna Tools, the system a ready-mix company runs its trucks on',
    services: [
      {
        slug: 'automation',
        said: 'We type the same thing twice.',
        does: 'Software does the copying between the tools you already use.',
        paid: 'own',
      },
      {
        slug: 'ai-integration',
        said: 'Could AI handle some of my email?',
        does: 'It sorts the inbox and drafts replies for you to send.',
        paid: 'own',
      },
      {
        slug: 'desktop-apps',
        said: 'The office needs its own software.',
        does: 'Windows and Mac programs built around how the shop works.',
        paid: 'own',
      },
      {
        slug: 'mobile-apps',
        said: 'We need a phone app.',
        does: 'On both app stores.',
        paid: 'own',
      },
    ],
  },
]
