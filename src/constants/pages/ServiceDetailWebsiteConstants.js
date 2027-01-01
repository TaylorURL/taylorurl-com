// Page copy for the website services, by slug. `description` must fit the 155 characters a search
// result shows.
export const WEBSITE_DETAIL = {
  'new-website': {
    closing: 'Hi Trenton. I need a website for my business.',
    title: 'Designed from scratch around your business.',
    description:
      'A custom website for a Baytown or Houston business. I design, write, build, and launch it from scratch, and I quote the job before work starts.',
    lede: 'I handle the design, writing, build, domain, and launch, whether you’ve never had a site or you have one somebody set up years ago and walked away from.',
    lead: 'I handle the design, writing, build, domain, and launch. Pick a client and see how little two of their sites have in common.',
    facts: [
      { label: 'How long', value: 'Two to four weeks' },
      { label: 'Price', value: 'One build fee, then a monthly' },
      { label: 'Before work starts', value: 'Both figures in writing' },
    ],
    covers: [
      {
        title: 'Design from scratch',
        body: 'I draw the layout, type, and color for your business. There’s no theme underneath, so nobody else has the same one.',
      },
      {
        title: 'The writing',
        body: 'I write the page copy from what you tell me on the first call, then edit it until it sounds like you talking.',
      },
      {
        title: 'Every screen',
        body: 'I open every page on phones, tablets, and computers and check it by hand.',
      },
      {
        title: 'Domain and launch',
        body: 'I register your web address or move it over, keep your email running, and put the site live.',
      },
      {
        title: 'Found from day one',
        body: 'Titles, descriptions, structured data, and a sitemap are all in place on launch day, so Google can read the site the first time it looks.',
      },
      {
        title: 'Finished at launch',
        body: 'Your photos, hours, prices, and contact details are all in before the site goes live.',
      },
    ],
    timeline:
      'It takes two to four weeks from the first call to launch day, in the six steps on the process page.',
    running:
      'You pay one fee to build it, before the work begins, then a monthly that covers hosting, monitoring, changes, and the search work. Both depend on how big the project is, so you get the two figures in writing and agree to them before anything starts.',
    example: {
      host: 'dickinsonbayoufleeting.com',
      line: 'Two gated waterfront yards leased by the month. The rates are on the home page and the phone number is on every screen, because people open this site on a dock with one bar of signal.',
    },
    related: ['redesign', 'online-tools', 'care'],
  },

  redesign: {
    closing: 'Hi Trenton. My site looks old and I want it rebuilt.',
    title: 'Rebuilt from the ground up.',
    description:
      'I rebuild small business sites that stopped bringing work in. New design, new pages, old addresses still working, two to four weeks start to finish.',
    lede: 'If your site has stopped bringing in work, I rebuild it from the ground up. Every address people find your current pages under keeps working.',
    facts: [
      { label: 'How long', value: 'Two to four weeks' },
      { label: 'Price', value: 'Priced like a new build' },
      { label: 'Old addresses', value: 'Kept working, with redirects' },
    ],
    covers: [
      {
        title: 'A look at what’s there',
        body: 'I work out what the current site does well, where it loses people, and which pages are worth keeping.',
      },
      {
        title: 'Completely rebuilt',
        body: 'You get new structure, new pages, and new code. Nothing from the old build is left underneath.',
      },
      {
        title: 'Addresses kept',
        body: 'Every page worth keeping redirects to its replacement, so old links and search results still work.',
      },
      {
        title: 'Content carried over',
        body: 'I move over your text, photos, reviews, and anything else worth keeping.',
      },
      {
        title: 'Faster pages',
        body: 'Built to load quickly on a phone on mobile data.',
      },
      {
        title: 'A clean switch',
        body: 'I move your domain, hosting, and mail records on a date you pick, and the old site stays up until the new one answers.',
      },
    ],
    timeline: 'Two to four weeks, about as long as a new site, because you’re getting one.',
    running:
      'You pay one fee to rebuild it, before the work begins, then a monthly to run it. I price it the way I price a new build.',
    example: {
      host: 'faded-barbershop.com',
      line: 'Fades, beard shaping, and straight razor shaves on Main Street in Liberty. Friday is the walk-in day, which is what most callers want to know.',
    },
    related: ['new-website', 'seo', 'care'],
  },

  care: {
    closing: 'Hi Trenton. I need someone to keep my site running.',
    title: 'What the monthly pays for.',
    description:
      'Hosting, backups, security, changes any time, and realtime error monitoring. The monthly keeps your site online, and there’s no fee per change.',
    lede: 'Hosting, backups, security, monitoring, and any change you want, for as long as the site runs.',
    facts: [
      { label: 'Starts', value: 'The day the build is paid for' },
      { label: 'Changes', value: 'Any time, with no per-change fee' },
      { label: 'Price', value: 'One monthly fee, the same for one change or ten' },
    ],
    covers: [
      {
        title: 'Hosting and backups',
        body: 'I handle hosting, daily backups, updates, and security without you having to ask.',
      },
      {
        title: 'Changes any time',
        body: 'Send me new photos, new prices, or a new page. I don’t charge for changes, and there’s no ticket to file.',
      },
      {
        title: 'Realtime error monitoring',
        body: 'If the site throws an error in a visitor’s browser, I hear about it as it happens.',
      },
      {
        title: 'Watched around the clock',
        body: 'Uptime is checked continuously, and anyone can read the results on the status page.',
      },
      {
        title: 'Found on Google',
        body: 'I keep doing organic search work every month the site is under care.',
      },
      {
        title: 'Text me directly',
        body: 'Changes go straight to my phone, and I make them myself.',
      },
    ],
    timeline: 'It starts the day the build is paid for and runs for as long as the site is online.',
    running: 'It’s one monthly fee, whether you ask for one change or ten.',
    ask: {
      timeline: 'When does it start?',
      running: 'What does it cost?',
    },
    related: ['seo', 'business-email', 'new-website'],
  },

  'ad-tracking': {
    closing: 'Hi Trenton. I want to know which ad made the phone ring.',
    title: 'Tracking installed before your first ad runs.',
    description:
      'Meta Pixel, Google Ads tag, Tag Manager, and GA4 installed on your Baytown business website and recording real leads, before you spend on ads.',
    lede: 'I install the Meta Pixel, the Google Ads tag, and the analytics behind them, and set them to record what matters: a booked job, a form that reached your inbox, a call.',
    facts: [
      { label: 'Installed', value: 'While the site is built' },
      { label: 'On a site I build', value: 'Part of the price of the site' },
      { label: 'On a site somebody else built', value: 'Quoted on its own, in writing' },
    ],
    covers: [
      {
        title: 'Meta Pixel',
        body: 'It fires on real events, like a booking or a form sent, as well as on page loads.',
      },
      {
        title: 'Conversions API',
        body: 'The same events are sent from the server as well as the browser, so a blocked browser doesn’t lose them.',
      },
      {
        title: 'Google Ads tag',
        body: 'The tag is in place with enhanced conversions switched on, so Google counts leads instead of clicks.',
      },
      {
        title: 'Tag Manager and analytics',
        body: 'Google Tag Manager carries the tags, and Google Analytics 4 reports on the same events the ads count.',
      },
      {
        title: 'Where the lead came from',
        body: 'The campaign, the ad, and the click are saved with the form, so every lead says what brought it in.',
      },
      {
        title: 'Written into the code',
        body: 'I build the events and audiences into the site itself. Pasted into a dashboard, they break the next time a page changes.',
      },
    ],
    sections: [
      {
        id: 'early',
        title: 'It’s worth more in year two than at launch',
        items: [
          {
            title: 'Launch day',
            body: 'The pixel fires on the first visitor, and the conversion events already have their names. You aren’t waiting on a second project or a second invoice.',
          },
          {
            title: 'Six months in',
            body: 'The retargeting audience holds six months of real visitors, and the ad platforms have a conversion history to read.',
          },
          {
            title: 'The day you advertise',
            body: 'There’s nothing to install, and nobody spends a month teaching the platforms what the site already knows. Your first campaign uses data the site has been collecting since it went live.',
          },
        ],
      },
      {
        id: 'platforms',
        as: 'question',
        question: 'Which accounts does it all run through?',
        lede: 'I open each one in the business’s name and set it up inside your own account, where it stays.',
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
            body: 'You can add a tag next year without a code change.',
          },
          {
            title: 'Google Ad Manager',
            body: 'For sites that carry advertising of their own.',
          },
          {
            title: 'Your own accounts',
            body: 'Your site never depends on an account somebody else owns. Each platform bills its own charges.',
          },
        ],
      },
    ],
    timeline:
      'I install it while I build the site, then test it before launch by firing every event and reading it back on each platform. On a site that already exists, it takes a few days.',
    running:
      'On a site I build, the tracking is part of the price of the site. On a site somebody else built, I quote it on its own, and you get the figure in writing first. Each ad platform bills its own charges.',
    ask: { running: 'What does it cost?' },
    related: ['seo', 'online-tools', 'new-website'],
  },
}
