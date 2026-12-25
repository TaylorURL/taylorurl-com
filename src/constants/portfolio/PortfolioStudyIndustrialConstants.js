/**
 * Study text for industrial and field-work clients, by portfolio slug. Import it only through
 * PortfolioStudyConstants, or it joins the bundle every page loads.
 * Claim only what the live site or the project's repository shows.
 * `title` must stay short enough that the brand suffix fits.
 */
export const INDUSTRIAL_STUDIES = {
  'smyrna-tools': {
    title: 'Smyrna Tools Operations Platform',
    description:
      'How the Smyrna Ready Mix operations platform is built: fleet records, personnel lifecycle, and plant efficiency reporting behind one authenticated portal.',
    summary:
      'The operations platform Smyrna Ready Mix runs its fleet, its people, and its plant figures on.',
    sector: 'Operations platform',
    business: [
      'Smyrna Ready Mix is a concrete producer working plants across several regions. Running one means keeping track of hundreds of moving assets, an operator workforce flowing through onboarding and duty changes, and plant efficiency numbers that only say anything once they roll up across regions.',
      'Smyrna Tools is the internal platform that holds all three. It sits behind a sign-in, so the public side of the site is the door and nothing else.',
    ],
    site: [
      {
        title: 'Every asset carries its own history',
        body: 'Mixers, tractors, trailers, equipment, and pickup trucks, each with a verification status, service tracking, and a change-history timeline that keeps every edit.',
      },
      {
        title: 'Every operator, from hire to last day',
        body: 'The operator lifecycle from onboarding through training, active duty, light duty, and separation, alongside manager profiles and role-based access.',
      },
      {
        title: 'Plant efficiency, scored and reported',
        body: 'Plant efficiency scoring, live dashboards, and weekly role-based reports across regions, with charts and export to Excel.',
      },
    ],
    build: [
      {
        title: 'Every write goes through the server',
        body: 'The browser never mutates the database directly. Writes travel through edge functions, and Postgres row-level security decides what an account can read.',
      },
      {
        title: 'Two themes, described once',
        body: 'Light and dark themes come from one set of semantic tokens, so a surface is described once rather than twice.',
      },
      {
        title: 'Watched in production',
        body: 'Sentry carries the errors, and analytics and speed measurement run alongside it, so a fault on a plant floor is visible without waiting for somebody to report it.',
      },
    ],
    stack: [
      'React 19',
      'React Router 7',
      'Vite 6',
      'Tailwind CSS 3',
      'Supabase',
      'Recharts',
      'Sentry',
      'Vercel',
    ],
  },

  'impressiva-printing': {
    title: 'Impressiva Printing Order Portal',
    description:
      'How the Impressiva Printing site works: a print catalog, a client portal for artwork and proofs, and an admin panel that runs the jobs.',
    summary:
      'A print shop storefront, and behind it the artwork, proof, and job pipeline the floor already runs.',
    sector: 'Custom printing',
    business: [
      'Impressiva Printing is a custom print shop in Pasadena. It does screen printing and embroidery on shirts, hoodies, hats, and company uniforms.',
      'The same shop makes banners and signs, stickers, vehicle wraps, window graphics, engraved cups, business cards, and flyers.',
    ],
    site: [
      {
        title: 'A catalog written in the shop’s own terms',
        body: 'Each thing the shop makes has a page of its own, from screen printing and embroidery to vehicle wraps, stickers, and business cards.',
      },
      {
        title: 'The job flow, stated up front',
        body: 'What to send for a quote, that the shop returns a proof, and that nothing is made until the proof is approved.',
      },
      {
        title: 'The customer watches the job move',
        body: 'Customers open an order, upload print-ready artwork, approve the proof, and follow the job through the shop’s own pipeline rather than through a thread of emails.',
      },
      {
        title: 'The same pipeline from any device',
        body: 'Staff work the same pipeline from an admin panel on any device: check artwork, send proofs, run jobs, and keep the customer book.',
      },
    ],
    build: [
      {
        title: 'Static files, with a database behind them',
        body: 'The site ships as static files, but accounts, sessions, orders, and uploaded artwork live in Postgres behind row-level security, with one data layer between the app and the tables.',
      },
      {
        title: 'Artwork travels with the order',
        body: 'A file is read into the order record itself, print-ready PDFs alongside PNG, JPEG, and SVG.',
      },
    ],
    stack: ['React 19', 'Vite 7', 'Tailwind CSS 3', 'Supabase', 'Vercel'],
  },

  'dickinson-bayou-fleeting': {
    title: 'Dickinson Bayou Fleeting Website',
    description:
      'How Dickinson Bayou Fleeting argues for a dock lease: two five-acre yards on the Texas Gulf Coast, the monthly rates, and the crew that comes with them.',
    summary:
      'Two waterfront yards let by the month, and a site whose whole argument is what a lease at either one carries.',
    sector: 'Marine services',
    business: [
      'Dickinson Bayou Fleeting runs coastal barge fleeting, marine services, and long-term waterfront dock leasing on Galveston Bay, the Houston Ship Channel, and the Gulf Intracoastal Waterway.',
      'The two yards are five gated acres each: Dickinson on Galveston Bay at $4,100 a month and Freeport on the GIWW at $4,800. The reach named on the site runs from Dickinson out through Texas City, League City, Kemah, Bacliff, Seabrook, La Marque, Galveston, Pasadena, Houston, and Freeport.',
    ],
    site: [
      {
        title: 'The rate is on the page',
        body: 'Both monthly rates, the acreage, and the seven jobs the shore crew already covers are stated outright rather than held behind a quote form. An operator comparing yards can do the comparison here.',
      },
      {
        title: 'Contact from anywhere on the page',
        body: 'Fleeting is a phone-call business, so the number sits in the strip above the bar on a desk and on a fixed bar under the thumb on a phone, one tap from any screen.',
      },
      {
        title: 'The whole site behind one key',
        body: 'A search over every service, yard, rate, question, and town the site names, opened on the command pair or a bare slash, so a returning operator does not navigate to a figure they already know exists.',
      },
    ],
    build: [
      {
        title: 'No color, and no need for one',
        body: 'The palette is black, white, and the grays between. Rank comes from tone, weight, and the rules that fence each band, so nothing on the page is competing with the one filled control that is the action.',
      },
      {
        title: 'Two faces, each with one job',
        body: 'Condensed caps set every heading and figure. Labels, controls, and running text, everything a reader is meant to read as words, are set in the body face at sentence case with no tracking opened up under it.',
      },
      {
        title: 'The placeholder is the page',
        body: 'While a page is loading, its header is drawn as ruled bars sized from the same type scale, so a page that carries an actions row reserves the room for one. Nothing on screen moves when the content lands.',
      },
      {
        title: 'Deliberately small',
        body: 'No framework routing, no CSS-in-JS, and no cookie banner. What is left is a small React bundle, because the one-bar connection it loads on is the constraint that matters.',
      },
    ],
    stack: ['React 19', 'Create React App', 'Tailwind CSS 3', 'Vercel'],
  },

  'southeast-arbor-care': {
    title: 'Southeast Arbor Care Tree Service Website',
    description:
      'How the Southeast Arbor Care site works: a page for each tree service and each town the trucks reach from Pasadena, and an estimate form that takes a photo.',
    summary:
      'A family-run tree service in Pasadena, on a site built around the jobs it takes and the towns it works.',
    sector: 'Tree service',
    business: [
      'Terry Lloyd started Southeast Arbor Care in Pasadena, Texas, in 1991. The work is removal, trimming and pruning, stump grinding, storm and emergency calls, lot clearing, and tree health work such as deep-root feeding and cabling.',
      'The trucks work Pasadena, Deer Park, La Porte, Clear Lake and Webster, Baytown, and the southeast side of Houston inside Beltway 8. Southeast Arbor Care answers storm calls after hours.',
    ],
    site: [
      {
        title: 'A page for every job',
        body: 'Removal, trimming, stump grinding, storm work, lot clearing, and tree health each get a page saying what the job includes and how it is done.',
      },
      {
        title: 'Towns written one at a time',
        body: 'Each town the trucks reach has its own page about its own trees. The Pasadena page covers the water oaks and pines, the La Porte page covers what salt air does to a canopy, and the Clear Lake page covers the old live oaks.',
      },
      {
        title: 'The number stays in reach',
        body: 'On a phone, a bar pinned to the bottom of every page holds the phone number and a link to the estimate form. The form asks for a name, a phone number, the address of the tree, and what needs doing, plus an optional photo.',
      },
    ],
    build: [
      {
        title: 'Every business fact in one file',
        body: 'The phone number, address, hours, owner, and profile links live in one place, so a change is one edit. A detail that is not settled yet stays empty.',
      },
      {
        title: 'A storm switch',
        body: 'One setting puts a storm-response bar with the phone number above every page, and switching it off after the storm takes the bar down.',
      },
      {
        title: 'Described to search as a tree service',
        body: 'The front page, the estimate page, and each town page describe the business to search engines as a tree service, with its address, its hours, and the towns it serves.',
      },
    ],
    stack: ['React 19', 'React Router 7', 'Vite 7', 'Tailwind CSS 3', 'Vercel'],
  },

  tiretracker: {
    title: 'TireTracker Field Service Software',
    description:
      'How TireTracker is built: roadside service logging for commercial tire shops, with DOT codes, photos, and signatures, and a portal for fleet customers.',
    summary: 'Service recordkeeping for commercial tire shops, and the fleet portal that reads it.',
    sector: 'Studio product',
    business: [
      'TireTracker is a TaylorURL product rather than a client site. A shop logs what its technicians did to which tires on which trucks, and its fleet customers see that history in a portal of their own.',
      'It is a recordkeeping product rather than a billing one. What it captures is the work: tire positions, DOT codes, tread depths, photos, and signatures, so a shop and its customers stop disagreeing about what was done.',
    ],
    site: [
      {
        title: 'Logged where the work happens',
        body: 'A technician records a job from the roadside, with the codes, the depths, the photographs, and the signature attached to it at the time.',
      },
      {
        title: 'The fleet reads its own history',
        body: 'The customer signs in and reads their own service history rather than asking for it.',
      },
      {
        title: 'One subscription, and no more money moving',
        body: 'The shop’s own subscription is the only payment the product handles.',
      },
    ],
    build: [
      {
        title: 'Tenant isolation, enforced twice',
        body: 'Every query is scoped to a shop in application code, and Postgres row-level security backs it up. Routes are assembled from wrappers that set the security context, so a route written by hand reads and writes nothing.',
      },
      {
        title: 'Deletes are soft',
        body: 'Records, photos, vehicles, and clients carry a deletion timestamp, reads filter them out, and a scheduled job removes for good what has been gone thirty days.',
      },
      {
        title: 'Photos out of the database',
        body: 'Uploads go to object storage through a queue, so a technician on a weak signal is not holding a job open waiting on an image.',
      },
    ],
    stack: [
      'Next.js 16',
      'Clerk',
      'Prisma',
      'Neon Postgres',
      'Tailwind CSS 4',
      'Stripe',
      'Cloudflare R2',
      'Sentry',
      'Vercel',
    ],
  },

  'hollingshead-harbor': {
    title: 'Hollingshead Harbor Marine Site',
    description:
      'How the Hollingshead Harbor site works: bulk cargo, vessel and barge charter, a fleet page, and a one-page employment application built for a phone.',
    summary:
      'The marine division of SRM, its thirteen-harbor network, and an application a deckhand can finish on a phone.',
    sector: 'Marine transportation',
    business: [
      'Hollingshead Harbor is the marine arm of SRM, family-owned since 1999. It moves bulk dry cargo, charters vessels and barges, and runs full-service ports across a network of thirteen harbors.',
      'Hiring is a constant, which is why the employment application is treated as a first-class page rather than as a PDF hidden behind a careers link.',
    ],
    site: [
      {
        title: 'The application, on one page',
        body: 'Position, contact details, four employers, personal history, and a signed acknowledgment, all on a single screen. Most applicants fill this in on a phone standing on a dock, and they do not come back for a second attempt.',
      },
      {
        title: 'The fleet, on a page of its own',
        body: 'An equipment page covering the towboats and barges the division runs. A charter inquiry starts from the route and the tonnage, and the office answers with the equipment that fits.',
      },
      {
        title: 'Who the company is',
        body: 'Pages for what it does, how it began, its core values, and where it sits inside the wider SRM family.',
      },
    ],
    build: [
      {
        title: 'Checked twice, then mailed',
        body: 'The application validates in the browser and again on the server, then reaches the hiring inbox as a formatted email with the resume attached.',
      },
      {
        title: 'Pages the office edits without a CMS',
        body: 'Job postings and fleet equipment are two JSON files. Adding a boat or a job description is a data edit rather than a code change.',
      },
    ],
    stack: ['React 19', 'React Router 7', 'Vite 7', 'Tailwind CSS 3', 'Resend', 'Vercel'],
  },

  'compound-scale-services': {
    title: 'Compound Industrial Scale Services Website',
    description:
      'How the Compound Industrial Scale Services site works: calibration and repair pages, a parts catalog, and a quote list that composes one email to sales.',
    summary:
      'Scale calibration, repair, and a parts counter in Huffman, Texas, running with no backend at all.',
    sector: 'Industrial services',
    business: [
      'Compound Industrial Scale Services works on industrial and commercial weighing equipment out of Huffman, Texas: on-site calibration against certified test weights with a certificate for the customer’s records, repair and troubleshooting, scheduled preventive maintenance, and installation.',
      'It also runs a parts counter, covering load cells, indicators and displays, junction boxes and cable, printers and supplies, test weights, and mounting hardware.',
    ],
    site: [
      {
        title: 'Two things a caller ever wants',
        body: 'A customer arrives with a scale reading wrong or a part that has failed, and needs either a technician or a price. Both paths are on the front page.',
      },
      {
        title: 'A page for every part',
        body: 'Each catalog entry is its own indexable URL with structured data, which is what somebody searching a symptom or a component name lands on.',
      },
      {
        title: 'A cart that ends at a salesperson',
        body: 'Parts collect in a list, each carrying the make, model, and capacity of the scale it is meant for, so one message reaches sales with everything needed to price it.',
      },
    ],
    build: [
      {
        title: 'No server and no database',
        body: 'Forms hand a composed message to the visitor’s own mail program, and the quote list is held in the browser. There is no server-side customer data to secure, because there is none.',
      },
      {
        title: 'Content without a content system',
        body: 'Services and parts are data the site is built from, so the catalog grows by editing a file rather than by adding a page.',
      },
    ],
    stack: ['React 19', 'React Router 7', 'Vite 7', 'Tailwind CSS 3', 'Vercel'],
  },
}
