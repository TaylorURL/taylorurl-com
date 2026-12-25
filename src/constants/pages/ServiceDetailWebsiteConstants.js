// Page copy for the website services, by slug. `description` must fit the 155 characters a search
// result shows.
export const WEBSITE_DETAIL = {
  'new-website': {
    look: 'rows',
    closing: 'Hi Trenton. I need a website for my business.',
    title: 'Designed around your business, not a template.',
    description:
      'A custom website for a Baytown or Houston business: designed, written, built, and launched from scratch. I quote the job before work starts.',
    lede: 'Design, writing, build, domain, and launch all happen here, whether you have never had a site or you have a page somebody set up years ago and walked away from.',
    lead: 'Design, writing, build, domain, and launch all happen here. Pick a client and see how little two of them share.',
    facts: [
      { label: 'How long', value: 'Two to four weeks' },
      { label: 'Price', value: 'One build fee, then a monthly' },
      { label: 'Before work starts', value: 'Both figures in writing' },
    ],
    covers: [
      {
        title: 'Design from scratch',
        body: 'Layout, type, and color drawn for your business. No theme underneath it, so nothing else is wearing the same one.',
      },
      {
        title: 'The writing',
        body: 'Page copy written from what you tell me on the first call, then edited until it sounds like you talking.',
      },
      {
        title: 'Every screen',
        body: 'Phones, tablets, and computers. Each one opened and checked by hand.',
      },
      {
        title: 'Domain and launch',
        body: 'The web address registered or moved across, mail left running, and the site put live.',
      },
      {
        title: 'Found from day one',
        body: 'Titles, descriptions, structured data, and a sitemap all in place on launch day, so Google can read the site the first time it looks.',
      },
      {
        title: 'Handed over working',
        body: 'Photos, hours, prices, and contact details all in, so the site is finished when it goes live.',
      },
    ],
    timeline:
      'Two to four weeks from the first call to launch day, in the six steps the process page sets out.',
    running:
      'One fee to build it, paid once before the work begins, then a monthly to host it, watch it, change it, and carry on the search work. What moves both is how big the whole project is, so you get the two figures in writing and agree to them before anything starts.',
    example: {
      host: 'dickinsonbayoufleeting.com',
      line: 'Two gated waterfront yards let by the month, with the rates on the home page and the phone number on every screen, because a phone on one bar out on a dock is what the site has to load on.',
    },
    related: ['redesign', 'online-tools', 'care'],
  },

  redesign: {
    look: 'pairs',
    ground: 'navy',
    closing: 'Hi Trenton. My site looks old and I want it rebuilt.',
    title: 'Rebuilt from the frame up.',
    description:
      'Rebuilding a small business site that stopped bringing work in. New design, new pages, old addresses still working, two to four weeks start to finish.',
    lede: 'A site that has stopped bringing work in gets rebuilt from the frame up, and every address your current pages are found under keeps working.',
    facts: [
      { label: 'How long', value: 'Two to four weeks' },
      { label: 'Price', value: 'Priced the way a new build is' },
      { label: 'Old addresses', value: 'Kept working, with redirects' },
    ],
    covers: [
      {
        title: 'A read of what’s there',
        body: 'What the current site does well, where it loses people, and which pages are worth carrying over.',
      },
      {
        title: 'Rebuilt, not patched',
        body: 'New structure, new pages, new code. Nothing from the old build carries through underneath.',
      },
      {
        title: 'Addresses kept',
        body: 'Every page worth keeping redirects to its replacement, so old links and search results still land.',
      },
      {
        title: 'Content carried over',
        body: 'Text, photos, reviews, and anything else earning its place moves across.',
      },
      {
        title: 'Faster pages',
        body: 'Built to load quickly on a phone on mobile data.',
      },
      {
        title: 'A clean switch',
        body: 'Domain, hosting, and mail records moved on a date you pick, with the old site up until the new one answers.',
      },
    ],
    timeline: 'Two to four weeks. A redesign takes about as long as a new site, because it is one.',
    running:
      'One fee to rebuild it, paid once before the work begins, then a monthly to run it. I price it the way I price a new build.',
    example: {
      host: 'faded-barbershop.com',
      shape: 'phone',
      line: 'Fades, beard shaping, and straight razor shaves on Main Street in Liberty. Friday is the walk-in day, which is the one thing most callers are ringing to find out.',
    },
    related: ['new-website', 'seo', 'care'],
  },

  care: {
    look: 'lead',
    closing: 'Hi Trenton. I need someone to keep my site running.',
    title: 'What the monthly pays for.',
    description:
      'Hosting, backups, security, changes any time, and realtime error monitoring. The monthly is what keeps the site online. No per-change fee.',
    lede: 'Hosting, backups, security, monitoring, and any change you want, for as long as the site runs.',
    facts: [
      { label: 'Starts', value: 'The day the build is paid for' },
      { label: 'Changes', value: 'Any time, with no per-change fee' },
      { label: 'Price', value: 'One monthly fee, the same for one change or ten' },
    ],
    covers: [
      {
        title: 'Hosting and backups',
        body: 'Hosting, daily backups, updates, and security handled without being asked.',
      },
      {
        title: 'Changes any time',
        body: 'New photos, new prices, a new page. There is no fee for a change and no ticket to file.',
      },
      {
        title: 'Realtime error monitoring',
        body: 'Every fault the site throws in a visitor’s browser reaches me as it happens.',
      },
      {
        title: 'Watched around the clock',
        body: 'Uptime checked continuously, and what it finds is published on the status page for anyone to read.',
      },
      {
        title: 'Found on Google',
        body: 'Organic search work every month the site is under care. It does not stop at launch day.',
      },
      {
        title: 'Text me directly',
        body: 'Changes go straight to my phone. No account manager, no support queue.',
      },
    ],
    timeline: 'Starts the day the build is paid for and runs for as long as the site is online.',
    running: 'One monthly fee, the same whether you ask for one change or ten.',
    ask: {
      timeline: 'When does it start?',
      running: 'What does it cost?',
    },
    related: ['seo', 'business-email', 'new-website'],
  },

  'ad-tracking': {
    look: 'pairs',
    closing: 'Hi Trenton. I want to know which ad made the phone ring.',
    title: 'The tracking installed before the first ad runs.',
    description:
      'Meta Pixel, Google Ads tag, Tag Manager, and GA4 installed on a Baytown business website and firing on real leads, set up before you spend on ads.',
    lede: 'The Meta Pixel, the Google Ads tag, and the analytics behind them, firing on the things that matter: a booked job, a form that reached your inbox, a call.',
    facts: [
      { label: 'Installed', value: 'While the site is built' },
      { label: 'On a site I build', value: 'Part of the price of the site' },
      { label: 'On a site somebody else built', value: 'Quoted on its own, in writing' },
    ],
    covers: [
      {
        title: 'Meta Pixel',
        body: 'Installed and firing on real events, a booking or a form sent, rather than on page loads alone.',
      },
      {
        title: 'Conversions API',
        body: 'The same events sent from the server as well as the browser, so a blocked browser does not lose them.',
      },
      {
        title: 'Google Ads tag',
        body: 'The tag in place with enhanced conversions switched on, so Google counts the lead and not the click.',
      },
      {
        title: 'Tag Manager and analytics',
        body: 'Google Tag Manager carrying the tags, and Google Analytics 4 reporting against the same events the ads count.',
      },
      {
        title: 'Where the lead came from',
        body: 'The campaign, the ad, and the click carried through the form, so every lead says what brought it in.',
      },
      {
        title: 'Written into the code',
        body: 'Events and audiences built into the site rather than pasted into a dashboard, where the next page change breaks them.',
      },
    ],
    sections: [
      {
        id: 'early',
        title: 'Worth more in year two than it was at launch',
        items: [
          {
            title: 'Launch day',
            body: 'The pixel fires on the first visitor. The conversion events already have their names. Nothing is waiting on a second project or a second invoice.',
          },
          {
            title: 'Six months in',
            body: 'The retargeting audience holds six months of real visitors, and the ad platforms have a conversion history to read.',
          },
          {
            title: 'The day you advertise',
            body: 'There is nothing to install and nobody spends a month teaching the platforms what the site already knows. The first campaign runs against data the site has been collecting since it went live.',
          },
        ],
      },
      {
        id: 'platforms',
        as: 'question',
        question: 'Which accounts does it all run through?',
        lede: 'I open each one in the business’s name, set it up inside your own account, and leave it there.',
        items: [
          {
            title: 'Meta',
            body: 'Facebook and Instagram ads, through the Pixel and the Conversions API.',
          },
          {
            title: 'Google Ads',
            body: 'Search and display campaigns, with enhanced conversions sending.',
          },
          {
            title: 'Google Analytics 4',
            body: 'Every visit and every event, reported in the account opened in your name.',
          },
          {
            title: 'Google Tag Manager',
            body: 'A tag added next year needs no code change.',
          },
          {
            title: 'Google Ad Manager',
            body: 'Where the site carries advertising of its own.',
          },
          {
            title: 'Your own accounts',
            body: 'Nothing holds the site hostage to an account somebody else owns. Each platform bills its own charges.',
          },
        ],
      },
    ],
    timeline:
      'Installed while the site is built, and tested before launch by firing every event and reading it back on each platform. On a site that already exists it is a few days of work.',
    running:
      'On a site I build, the tracking is part of the price of the site. On a site somebody else built, I quote it on its own, and you get the figure in writing first. Each ad platform bills its own charges.',
    ask: { running: 'What does it cost?' },
    related: ['seo', 'online-tools', 'new-website'],
  },
}
