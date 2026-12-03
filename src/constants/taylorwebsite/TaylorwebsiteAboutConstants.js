/**
 * What taylor.website's about page says.
 *
 * Same shape as the studio's half of `@constants/pages/AboutConstants`, because one view renders
 * both pages. What differs is the offer and the reach, not the layout.
 *
 * Nothing here names a town, a trade or a client, and the figures are counts of
 * what this site sells rather than measurements off a portfolio, because this
 * site has no portfolio to measure. The studio's stats are read off
 * `@constants/portfolio/PortfolioConstants`; these are written out, since a second site quoting the
 * studio's client scores would be borrowing proof it has not earned.
 */
export const ABOUT_PAGE = {
  seo: {
    title: 'About Trenton Taylor, Software Engineer',
    description:
      'Trenton Taylor builds custom software, repairs conversion tracking, and runs outbound email for companies anywhere, priced in writing before work starts.',
  },

  hero: {
    eyebrow: 'About Me',
    title: 'I scope the work, build it, and hand it over in your name.',
    description:
      'I am Trenton Taylor, a software engineer. I build software to order, repair conversion tracking that reports the wrong numbers, and run outbound email for companies anywhere.',
  },

  // The line under the photograph, in his words. The photo is of him and
  // Whitney; the dogs are named because they are part of the household a
  // reader is being introduced to, not because they are in the frame.
  photo: {
    alt: 'Trenton Taylor and his wife, Whitney',
    caption:
      'That’s me and my wife, Whitney. We also have two German Shepherds, who didn’t make it into the picture.',
  },

  story: {
    eyebrow: 'How It Usually Goes',
    heading: 'Work like this usually goes to a team you never meet.',
    paragraphs: [
      'An agency sells you the work, and the people who scoped it hand it to whoever is free. The person answering your email in month three has never opened the code.',
      'The other option is a contractor who takes the job, finishes it, and leaves you with something nobody can pick up: no repository you own, no account in your name, no written record of what was done.',
      'I take the first call, do the work, and answer your messages while it runs. Everything is handed over in your name with a written account of what was done, so you are not tied to me to keep using it.',
    ],
  },

  stats: [
    { value: '3', label: 'Services' },
    { value: '0', label: 'Account managers' },
    { value: 'Under an hour', label: 'Typical reply time' },
    { value: '0', label: 'Contracts with a term' },
  ],

  place: {
    label: 'Anywhere',
    body: 'Every part of this happens over calls, screen shares, and email, so where your company sits makes no difference to the work or the price. Nothing needs to be signed in person.',
  },

  values: [
    {
      title: 'You own what gets built',
      description:
        'The repository, the domains, and the accounts are registered in your name. Another engineer can pick the work up after me without asking me for anything.',
    },
    {
      title: 'Your messages land on my phone',
      description:
        'No account manager sits between you and the work. You send a message, it lands on my phone, and the answer usually comes back inside the hour.',
    },
    {
      title: 'A price and a date before anything starts',
      description:
        'Both come back in writing after the first call, and neither moves once you have agreed to them unless you ask for something that was not in the scope.',
    },
  ],

  work: {
    eyebrow: 'How I Work',
    headingLine: 'What you get',
    accentText: 'on every job.',
    lede: 'Three things that hold whichever service you buy, and whatever the work costs.',
  },

  processIntro: {
    eyebrow: 'Process',
    headingLine: 'Four steps from',
    accentText: 'first message to handover.',
    lede: 'This is the whole of it, start to finish. There is no onboarding sequence behind it.',
  },

  process: [
    {
      num: '01',
      title: 'You get in touch',
      description:
        'Tell me what the work is and what it has to do when it is done. A few sentences is plenty. There is no thirty-field intake form.',
      you: 'Send me a message',
      me: 'Reply usually within the hour',
    },
    {
      num: '02',
      title: 'We go through it',
      description:
        'A call, then a read of how the job runs now. I ask what I need to scope it, and say so if the work is not worth doing.',
      you: 'Walk me through the job',
      me: 'Ask what I need to price it',
    },
    {
      num: '03',
      title: 'You get a price and a date',
      description:
        'What gets built, how long it takes, what it costs, and what is not included. In writing, before anything is charged.',
      you: 'Read it and say yes or no',
      me: 'Send the scope, the price, and the date',
    },
    {
      num: '04',
      title: 'I do the work and hand it over',
      description:
        'You see where it stands as it goes rather than in a status email. At the end everything is in your name, with a written account of what was done. Outbound is the one that keeps running; the other two end when they are done.',
      you: 'Review as it goes',
      me: 'Build, test, and hand over',
    },
  ],

  closing: {
    eyebrow: 'Get in Touch',
    heading: 'Tell me about',
    accentText: 'the work.',
    description:
      'A few sentences on what you need and what it has to do when it is done. You usually get a reply within the hour: a straight answer on whether it is a fit, then a scope and a price.',
  },
}
