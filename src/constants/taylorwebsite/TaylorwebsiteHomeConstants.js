/** Must not borrow the studio's client work or ratings. `terms` is keyed by the service slugs. */
import { Clock, FileWarning, ReceiptText } from 'lucide-react'
import { SERVICE_LINES } from './TaylorwebsiteServiceConstants.js'

const TERMS = {
  'software-engineering': {
    blurb:
      'Applications, integrations, automations, and internal tools. The screens follow the steps the work already takes, and the repository is in your name from the first commit.',
    price: 'Per project, quoted in writing after the first call',
    timeline: 'A week or two for an integration, six to twelve weeks for a full application',
  },
  'tracking-repair': {
    blurb:
      'A conversion stops firing on a page load and starts firing on a booked job. Hashed contact details go back to the ad platform, so a conversion matches the click that caused it.',
    price: 'From $1,200, paid once before the work begins',
    timeline: 'A week or two, depending on how many places the trail is broken',
  },
  outbound: {
    blurb:
      'A sending domain registered in your name, with SPF, DKIM, and DMARC set and tested, then warmed over several weeks. Lists are researched one company at a time and nothing is bought from a broker.',
    price: 'From $1,500 a month, month to month, with setup billed once',
    timeline: 'Two to three weeks to set up, then a few more weeks of warming at low volume',
  },
}

export const HOME = {
  hero: {
    eyebrow: 'TaylorURL LLC · Companies anywhere',
    headline: ['Software built.', 'Tracking fixed.'],
    headlineAccent: 'Outbound run.',
    lede: 'A scope and a price in writing before any work starts, and a written account of what was done at the end.',
  },

  lines: {
    heading: 'Three services, priced before you commit.',
    tail: 'Each one names what it covers and how long it takes.',
    cta: 'See What It Covers',
    rows: [
      { label: 'Price', key: 'price' },
      { label: 'Timeline', key: 'timeline' },
    ],
    cards: SERVICE_LINES.map(line => ({ ...line, ...TERMS[line.slug] })),
  },

  how: {
    eyebrow: 'Process',
    headingLine: 'From first message',
    accentText: 'to handover.',
    lede: 'You deal with me from the first message to the handover, and the price is agreed in writing before any work starts.',
  },

  steps: [
    {
      step: '1',
      stage: 'You Start',
      title: 'Tell me what the work is',
      description:
        'Send the form and say what you need built or fixed and what it has to do when it is done. A few sentences is plenty. You usually get a reply within the hour.',
    },
    {
      step: '2',
      stage: 'I Scope It',
      title: 'A price and a date in writing',
      description:
        'A call, then a read of how the job runs now. What gets built, how long it takes, what it costs, and what is not included, all before anything is charged.',
    },
    {
      step: '3',
      stage: 'I Build',
      title: 'The work, then the handover',
      description:
        'You see where it stands as it goes rather than in a status email. At the end the repositories and the accounts are in your name, with a written account of what was done.',
    },
  ],

  cta: {
    eyebrow: 'Let’s Talk',
    heading: 'Get a scope and a price',
    accentText: 'before you commit',
    description:
      'Say what the work is and what it has to do when it is done. You usually get a reply within the hour, and it costs nothing to find out whether it is a fit.',
    replies: [
      { Icon: Clock, label: 'Usually a reply within the hour' },
      { Icon: ReceiptText, label: 'A scope and a price before any work starts' },
      { Icon: FileWarning, label: 'What is not included, named up front' },
    ],
  },
}
