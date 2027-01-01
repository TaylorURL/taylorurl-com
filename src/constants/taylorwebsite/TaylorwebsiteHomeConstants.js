/** Shows no client work or ratings: those belong to the studio's own site, not this one. */
import { SERVICE_PAGES } from './TaylorwebsiteServiceDetailConstants.js'
import { factOf } from '../../utils/taylorwebsite/TaylorwebsiteFactUtility.js'

const HEADLINE = {
  'software-engineering': 'Software built.',
  'tracking-repair': 'Tracking fixed.',
  outbound: 'Outbound run.',
}

/** One headline line per service, with the price and time its own page gives. */
export const PRICE_LIST = /* @__PURE__ */ SERVICE_PAGES.map(page => ({
  slug: page.slug,
  name: page.name,
  path: page.path,
  line: HEADLINE[page.slug],
  price: factOf(page, 'Price'),
  time: factOf(page, 'How long', 'Ready to send'),
}))

export const HOME = {
  lede: 'For companies anywhere. You get a scope and a price in writing before any work starts, and a written account of what was done at the end.',

  software: {
    heading: 'Typed once.\nShows up in both.',
    body: 'Applications, integrations, automations, and internal tools. The screens follow the steps the work already takes, and the repository is in your name from the first commit.',
    link: 'What software engineering covers',
    from: 'Where it is typed',
    to: 'Where it used to be typed again',
    fields: [
      { key: 'customer', label: 'Customer', value: 'Your next customer' },
      { key: 'job', label: 'Job', value: 'What they asked for' },
      { key: 'day', label: 'Day', value: 'Tuesday' },
    ],
  },

  tracking: {
    heading: 'Count the booked job,\nnot the page load.',
    body: 'A conversion stops firing on a page load and starts firing on a booked job. Hashed contact details go back to the ad platform, so a conversion matches the click that caused it.',
    link: 'What tracking repair covers',
    stops: ['Ad click', 'Page load', 'Form sent', 'Job booked'],
    states: [
      {
        key: 'broken',
        label: 'Broken',
        at: 1,
        note: 'Everyone who opens the page counts as a lead.',
      },
      {
        key: 'repaired',
        label: 'Repaired',
        at: 3,
        note: 'The booked job goes back to the ad platform, matched to its click.',
      },
    ],
  },

  outbound: {
    heading: 'A few a day at first, then it climbs.',
    body: 'A sending domain registered in your name, with SPF, DKIM, and DMARC set and tested, then warmed over several weeks. Lists are researched one company at a time and nothing is bought from a broker.',
    link: 'What outbound email covers',
    first: 'A handful of messages a day',
    last: 'Full rate',
  },

  process: {
    heading: 'From first message to handover,\nyou deal with me.',
    sheet: 'In writing, before anything is charged',
    scope: ['What gets built', 'How long it takes', 'What it costs'],
    excluded: 'What is not included',
    steps: [
      {
        title: 'Tell me what the work is',
        detail:
          'Send the form and say what you need built or fixed and what it has to do when it is done. A few sentences is plenty.',
      },
      {
        title: 'A price and a date in writing',
        detail: 'A call, then a read of how the job runs now. The scope comes from that.',
      },
      {
        title: 'The work, then the handover',
        detail:
          'You see where it stands as it goes rather than in a status email. At the end the repositories and the accounts are in your name, with a written account of what was done.',
      },
    ],
  },

  closing: {
    heading: 'Get a scope and a price before you commit.',
    body: 'Say what the work is and what it has to do when it is done. You usually get a reply within the hour, and it costs nothing to find out whether it is a fit.',
  },
}
