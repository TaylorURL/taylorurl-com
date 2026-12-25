// Page copy for the software services, by slug. `description` must fit the 155 characters a search
// result shows.
export const SOFTWARE_DETAIL = {
  'desktop-apps': {
    look: 'lead',
    closing: 'Hi Trenton. My front desk needs its own software.',
    title: 'Software that lives on the computer at the counter.',
    description:
      'Desktop software for Windows and Mac, built for Baytown businesses: the front desk, the back office, the workshop, wired to the website and quoted in writing.',
    lede: 'The program the front desk runs all day, built for Windows and Mac around how the work already runs, and wired to the same records as the website.',
    facts: [
      { label: 'Runs on', value: 'Windows and Mac' },
      { label: 'How long', value: 'Longer than a website, dated in writing' },
      { label: 'Price', value: 'One build fee, then a monthly' },
    ],
    covers: [
      {
        title: 'Windows and Mac',
        body: 'Built once and shipped for both, so the office machine and the laptop at home open the same program.',
      },
      {
        title: 'Drawn for the job',
        body: 'Screens laid out for the steps the work takes, in the order it takes them, with nothing on them the job does not need.',
      },
      {
        title: 'Works offline',
        body: 'Keeps working when the internet drops, and catches up on its own when it comes back.',
      },
      {
        title: 'Wired to the site',
        body: 'The app and the website read the same bookings, orders, and customers, so nothing is entered twice.',
      },
      {
        title: 'Talks to the hardware',
        body: 'Receipt printers, barcode scanners, label printers, and card readers, driven from the program rather than from a browser tab.',
      },
      {
        title: 'Updates itself',
        body: 'A new version arrives on its own, and nobody walks round the building installing it.',
      },
    ],
    sections: [
      {
        id: 'uses',
        title: 'What a local business runs on a desktop',
        items: [
          {
            title: 'Point of sale',
            body: 'The ticket, the receipt, the drawer, and the day’s takings, on a screen that never asks anyone to sign in again.',
          },
          {
            title: 'The workshop screen',
            body: 'Today’s jobs, what is waiting on parts, and what is ready to go out, on the monitor in the bay.',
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
        lede: 'Most of what a business does runs in a browser. Which one you need gets settled on the first call, before I quote anything.',
        items: [
          {
            title: 'The site is enough when',
            body: 'The work is done from different machines in different places, and nothing on it needs a printer or a scanner.',
          },
          {
            title: 'A desktop app earns its place when',
            body: 'One machine runs the same job all day, the internet cannot be trusted, or the program has to drive hardware on the desk.',
          },
        ],
      },
    ],
    timeline:
      'Longer than a website, because there is a program to build and a back end for it to talk to. You get the finish date in writing with the price.',
    running:
      'One fee to build it, paid once before the work begins, then a monthly to host the back end, publish updates, and keep it running on every machine. What moves the price is how much the program has to do.',
    related: ['mobile-apps', 'automation', 'ai-integration'],
  },

  automation: {
    look: 'rows',
    ground: 'pale',
    closing: 'Hi Trenton. I keep typing the same thing twice.',
    title: 'The work you still do by hand, done by software.',
    description:
      'Business automation for Baytown companies and freelancers: reports, follow-ups, and copying between systems, built to run on their own and quoted in writing.',
    lede: 'Stock that counts itself down as sales come in. Every job application in one list, sorted by who can start Monday. The day’s numbers in your inbox at seven.',
    facts: [
      { label: 'How long', value: 'A week or two for one automation' },
      { label: 'Price', value: 'Quoted per project, in writing' },
      { label: 'After that', value: 'A monthly keeps it running' },
    ],
    covers: [
      {
        title: 'A read of the job',
        body: 'A walk through the work as it runs now: the spreadsheet, the email thread, and the steps nobody wrote down. What gets built comes from that.',
      },
      {
        title: 'Systems wired together',
        body: 'Two tools that hold the same information and never exchange it, connected so a record entered once shows up in both.',
      },
      {
        title: 'Run on a schedule',
        body: 'The report somebody rebuilds every Monday runs on its own instead. When it fails it says so, rather than stopping quietly.',
      },
      {
        title: 'Set off by an event',
        body: 'A form sent, a payment landing, a job marked done. Each one kicks off whatever used to happen by hand next.',
      },
      {
        title: 'In the tools you have',
        body: 'Built around Jobber, Housecall Pro, QuickBooks, Toast, Google Sheets, or whatever you already run, wherever they allow it.',
      },
      {
        title: 'Yours to keep',
        body: 'The code, the accounts, and the schedules in your name, so another engineer can pick it up after me.',
      },
    ],
    // Shown by the first screen, one line of its example to each.
    uses: [
      {
        title: 'Follow-ups',
        body: 'The quote chased, the review asked for, the reminder sent the morning of the appointment, without anyone remembering to.',
      },
      {
        title: 'The weekly numbers',
        body: 'Sales, hours, and what is owed, pulled from where they live and put in front of you on a schedule.',
      },
      {
        title: 'Copying between systems',
        body: 'The order retyped into the accounts, the customer retyped into the mailing list. Each is entered once and the software copies it across.',
      },
      {
        title: 'Invoicing and chasing',
        body: 'The invoice sent when the job closes, and the reminder sent when it goes unpaid.',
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
            body: 'The jobs that eat an office manager’s week, taken off the desk so the people are on the work that pays.',
          },
          {
            title: 'A freelancer',
            body: 'The admin that runs into the evening: quotes, invoices, reminders, and the books. Built so the evenings are yours again.',
          },
        ],
      },
    ],
    timeline:
      'A single automation takes a week or two. A run of them across the business is scoped as one project, and you get the dates in writing before any work starts.',
    running:
      'I quote it per project, and you get the figure in writing before anything starts. What moves it is how many systems are involved and how much each has to do. After that a monthly keeps it running, watched, and fixed when a tool it talks to changes.',
    ask: { running: 'What does it cost?' },
    example: {
      host: 'smyrnatools.com',
      shape: 'report',
      line: 'Every mixer, tractor, and trailer a concrete producer owns, the operators running them, and the plant figures they produce, behind one sign-in, with the weekly reports sent by role.',
    },
    related: ['ai-integration', 'desktop-apps', 'mobile-apps'],
  },

  'ai-integration': {
    look: 'pairs',
    closing: 'Hi Trenton. Here’s what eats my week:',
    title: 'AI built around how your business runs.',
    description:
      'AI integration for Baytown businesses. I set up AI to manage email, help with the daily work, and take repetitive jobs off your team.',
    lede: 'No two businesses use it the same way, so I do not sell it as a package. Tell me where your time goes and I will work out what AI can take off it.',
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
        body: 'Scheduling, notes, reminders, and answers pulled from your own records, so less of the day goes on keeping track.',
      },
      {
        title: 'Automated systems',
        body: 'I map out the repetitive work and set it up to run on its own, so your team gets those hours back.',
      },
      {
        title: 'Customer questions',
        body: 'An assistant on the site that answers at two in the morning and hands the conversation to you when it needs a person.',
      },
      {
        title: 'Paperwork',
        body: 'Invoices, quotes, and forms read as they arrive, with what matters pulled out and filed where it goes.',
      },
      {
        title: 'Something else',
        body: 'If a job takes time and follows a pattern, AI can probably take some of it. Tell me about it.',
      },
    ],
    sections: [
      {
        id: 'how',
        title: 'A conversation first, then a plan for your business',
        items: [
          {
            title: 'A call about the work',
            body: 'You walk me through where the hours go. You do not need to know what AI can do before we talk.',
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
            body: 'Customer records are read to do the job and not used to train anyone’s model. The provider settings that say so are set before it reads anything.',
          },
          {
            title: 'A log of every action',
            body: 'What it read, what it drafted, and what it sent, written down where you can look.',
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
