// Page copy for the software services, by slug. `description` must fit the 155 characters a search
// result shows.
export const SOFTWARE_DETAIL = {
  'desktop-apps': {
    closing: 'Hi Trenton. My front desk needs its own software.',
    title: 'Software for the computer at your front counter.',
    description:
      'Desktop software for Windows and Mac, built for Baytown businesses: front desk, back office, or workshop. It connects to your site. Quoted in writing.',
    lede: 'It’s the program your front desk runs all day. I build it for Windows and Mac around how you already work, and it shares its records with your website.',
    facts: [
      { label: 'Runs on', value: 'Windows and Mac' },
      { label: 'How long', value: 'Longer than a website, with the date in writing' },
      { label: 'Price', value: 'One build fee, then a monthly' },
    ],
    covers: [
      {
        title: 'Windows and Mac',
        body: 'I build it once for both, so the office machine and the laptop at home open the same program.',
      },
      {
        title: 'Laid out for the job',
        body: 'The screens follow the steps of the work in the order you do them, and leave out anything the job doesn’t need.',
      },
      {
        title: 'Works offline',
        body: 'It keeps working when the internet drops and catches up when the connection comes back.',
      },
      {
        title: 'Connected to the site',
        body: 'The app and the website read the same bookings, orders, and customers, so nobody enters anything twice.',
      },
      {
        title: 'Talks to the hardware',
        body: 'The program runs your receipt printers, barcode scanners, label printers, and card readers directly.',
      },
      {
        title: 'Updates itself',
        body: 'New versions install on their own, so nobody has to walk around the building updating machines.',
      },
    ],
    sections: [
      {
        id: 'uses',
        title: 'What a local business runs on a desktop',
        items: [
          {
            title: 'Point of sale',
            body: 'The ticket, the receipt, the drawer, and the day’s sales, on a screen that never asks anyone to sign in again.',
          },
          {
            title: 'The workshop screen',
            body: 'A monitor in the bay showing today’s jobs, what’s waiting on parts, and what’s ready to go out.',
          },
          {
            title: 'The back office',
            body: 'Invoicing, stock, staff hours, and the reports somebody rebuilds in a spreadsheet every week.',
          },
          {
            title: 'A kiosk',
            body: 'Check-in, ordering, or sign-up on a screen customers use themselves, locked to that one job.',
          },
        ],
      },
      {
        id: 'fit',
        as: 'question',
        question: 'Do I need a desktop app, or is the site enough?',
        lede: 'Most of what a business does runs fine in a browser. We’ll settle which one you need on the first call, before I quote anything.',
        items: [
          {
            title: 'The site is enough when',
            body: 'People work from different machines in different places, and nobody needs a printer or a scanner.',
          },
          {
            title: 'A desktop app makes sense when',
            body: 'One machine runs the same job all day, you can’t count on the internet, or the program has to run hardware on the desk.',
          },
        ],
      },
    ],
    timeline:
      'It takes longer than a website, because I have to build both the program and the back end it talks to. You get the finish date in writing with the price.',
    running:
      'You pay one fee to build it, before the work begins, then a monthly to host the back end, publish updates, and keep it running on every machine. The price depends on how much the program has to do.',
    related: ['mobile-apps', 'automation', 'ai-integration'],
  },

  automation: {
    closing: 'Hi Trenton. I keep typing the same thing twice.',
    title: 'Software for the work you still do by hand.',
    description:
      'Business automation for Baytown companies and freelancers: reports, follow-ups, and copying between systems that run on their own. Quoted in writing.',
    lede: 'Your stock counts itself down as sales come in. Every job application lands in one list, sorted by who can start Monday. The day’s numbers are in your inbox at seven.',
    facts: [
      { label: 'How long', value: 'A week or two for one automation' },
      { label: 'Price', value: 'Quoted per project, in writing' },
      { label: 'After that', value: 'A monthly keeps it running' },
    ],
    covers: [
      {
        title: 'A look at the job',
        body: 'We walk through the work as it runs now, including the spreadsheet, the email thread, and the steps nobody wrote down. That tells me what to build.',
      },
      {
        title: 'Systems connected',
        body: 'If two of your tools hold the same information and never share it, I connect them so a record you enter once shows up in both.',
      },
      {
        title: 'Run on a schedule',
        body: 'The report somebody rebuilds every Monday runs on its own, and it tells you if it fails.',
      },
      {
        title: 'Set off by an event',
        body: 'When a form is sent, a payment lands, or a job is marked done, the software does the next step that somebody used to do by hand.',
      },
      {
        title: 'In the tools you have',
        body: 'I build around Jobber, Housecall Pro, QuickBooks, Toast, Google Sheets, or whatever you already run, as long as the tool allows it.',
      },
      {
        title: 'Yours to keep',
        body: 'The code, the accounts, and the schedules are in your name, so another engineer can pick it up after me.',
      },
    ],
    // Shown by the first screen, one line of its example to each.
    uses: [
      {
        title: 'Follow-ups',
        body: 'It chases the quote, asks for the review, and sends the reminder the morning of the appointment, so nobody has to remember.',
      },
      {
        title: 'The weekly numbers',
        body: 'Your sales, hours, and what you’re owed, pulled together and sent to you on a schedule.',
      },
      {
        title: 'Copying between systems',
        body: 'Somebody retypes the order into the accounts and the customer into the mailing list. With this, you enter each one once and the software copies it over.',
      },
      {
        title: 'Invoicing and chasing',
        body: 'It sends the invoice when the job closes, and a reminder if it goes unpaid.',
      },
    ],
    sections: [
      {
        id: 'who',
        as: 'question',
        question: 'Is it for a business with a crew, or one person doing all of it?',
        items: [
          {
            title: 'A business with staff',
            body: 'I take the jobs that eat your office manager’s week off the desk, so your people can spend that time on work that pays.',
          },
          {
            title: 'A freelancer',
            body: 'Quotes, invoices, reminders, and the books tend to run into the evening. I build this so you get your evenings back.',
          },
        ],
      },
    ],
    timeline:
      'One automation takes a week or two. If you need several across the business, I scope them as one project and give you the dates in writing before any work starts.',
    running:
      'I quote it per project, and you get the figure in writing before anything starts. The price depends on how many systems are involved and how much each one has to do. After that, a monthly keeps it running and watched, and covers fixing it when a tool it talks to changes.',
    ask: { running: 'What does it cost?' },
    example: {
      host: 'smyrnatools.com',
      line: 'One sign-in for every mixer, tractor, and trailer a concrete producer owns, the operators running them, and the plant figures they produce. Weekly reports go out by role.',
    },
    related: ['ai-integration', 'desktop-apps', 'mobile-apps'],
  },

  'ai-integration': {
    closing: 'Hi Trenton. Here’s what eats my week:',
    title: 'AI built around how your business runs.',
    description:
      'AI integration for Baytown businesses. I set up AI to manage email, help with the daily work, and take repetitive jobs off your team.',
    lede: 'No two businesses use it the same way, so I don’t sell it as a package. Tell me where your time goes and I’ll work out what AI can take off it.',
    facts: [
      { label: 'How long', value: 'A sorted inbox can run in a week or two' },
      { label: 'Price', value: 'Quoted per project, after a call' },
      { label: 'AI usage', value: 'Billed to an account in your name' },
    ],
    coversTitle: 'A few places it can start',
    covers: [
      {
        title: 'Email management',
        body: 'AI sorts the inbox as mail arrives, drafts or sends the routine replies, and puts the messages that need you at the top.',
      },
      {
        title: 'Help running the business',
        body: 'Scheduling, notes, reminders, and answers pulled from your own records, so you spend less of the day keeping track.',
      },
      {
        title: 'Automated systems',
        body: 'I map out the repetitive work and set it up to run on its own, so your team gets those hours back.',
      },
      {
        title: 'Customer questions',
        body: 'An assistant on the site answers questions, even at two in the morning, and hands the conversation to you when it needs a person.',
      },
      {
        title: 'Paperwork',
        body: 'AI reads invoices, quotes, and forms as they arrive, pulls out what matters, and files it where it goes.',
      },
      {
        title: 'Something else',
        body: 'If a job takes time and follows a pattern, AI can probably take some of it. Tell me about it.',
      },
    ],
    sections: [
      {
        id: 'how',
        title: 'We talk first, then you get a plan for your business',
        items: [
          {
            title: 'A call about the work',
            body: 'You walk me through where the hours go. You don’t need to know what AI can do before we talk.',
          },
          {
            title: 'A plan in writing',
            body: 'I tell you what AI can take on, how I would build it, and what it costs, in writing.',
          },
          {
            title: 'Built into what you use',
            body: 'I build it into the inbox, the site, and the tools you already run, so there is no new app to learn.',
          },
        ],
      },
      {
        id: 'data',
        as: 'question',
        question: 'What is it allowed to read, and where does that go?',
        items: [
          {
            title: 'Your accounts',
            body: 'I open the AI accounts in the business’s name, so what it reads and what it costs are yours to see.',
          },
          {
            title: 'Not used for training',
            body: 'Your customer records are read to do the job and are not used to train anyone’s model. I set that in the provider’s settings before it reads anything.',
          },
          {
            title: 'A log of every action',
            body: 'Everything it read, drafted, and sent is written down where you can look.',
          },
        ],
      },
    ],
    timeline:
      'It depends on what gets built. Something like a sorted inbox can be running in a week or two, and I scope larger systems as one project. Either way you get the dates in writing before any work starts.',
    running:
      'I quote each project on its own and give you the figure in writing after we talk, before anything starts. After that you pay a monthly and I keep it running, and the AI provider bills its usage to an account in your name.',
    ask: { running: 'What does it cost?' },
    related: ['automation', 'business-email', 'desktop-apps'],
  },
}
