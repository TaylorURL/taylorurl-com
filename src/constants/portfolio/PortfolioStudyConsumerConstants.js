/**
 * Study text for clients that serve the public, by portfolio slug. Import it only through
 * PortfolioStudyConstants, or it joins the bundle every page loads.
 * Claim only what the live site or the project's repository shows.
 * `title` must stay short enough that the brand suffix fits.
 */
export const CONSUMER_STUDIES = {
  'speedway-146': {
    title: 'Speedway 146 Go-Kart Site, Baytown TX',
    description:
      'How the Speedway 146 website works: race tickets, wristbands, and party packages sold through Stripe, with a staff back office on the same app.',
    summary:
      'An outdoor go-kart speedway on TX-146 that sells its own tickets, packages, and parties.',
    sector: 'Recreation',
    business: [
      'Speedway 146 is an outdoor go-kart track at 6750 TX-146 in Baytown, open Friday through Sunday. Heats run five minutes, adults race adults and kids race kids, and the timer stops for a breakdown or a caution so a racer gets the full five.',
      'The track is not only karts. Indoor bounce houses run alongside it, and a private party room seats up to sixty guests with twenty racing wristbands included.',
    ],
    site: [
      {
        title: 'Pricing that answers before the call',
        body: 'Wristbands, party packages, and bounce house rates are laid out on one page, including the wristband that runs two and a half hours of unlimited racing for a flat price.',
      },
      {
        title: 'A cart and a checkout',
        body: 'Ticket bundles, wristbands, and party packages go into a cart and out through Stripe Checkout, rather than stopping at a phone number.',
      },
      {
        title: 'Every party question, answered',
        body: 'Room capacity, included wristbands, decorating time, and catering sit on a dedicated page, so the phone call is about locking in a date instead of covering the basics.',
      },
      {
        title: 'Orders and revenue on the same app',
        body: 'The same app carries an authenticated panel for orders and revenue, plus a dashboard of the site’s own traffic, both reading straight from Postgres.',
      },
    ],
    build: [
      {
        title: 'Pricing is never trusted to the browser',
        body: 'An edge function re-prices every line of a cart against a canonical price map, applies tax, fees, and the group discount, and only then builds the Stripe session. A total edited in the browser does not survive the trip.',
      },
      {
        title: 'Row-level security on the back office',
        body: 'Orders, revenue, and traffic are read through policies in Postgres, so a staff screen is gated by the database rather than by the page that draws it.',
      },
    ],
    stack: ['React 18', 'Vite 6', 'Tailwind CSS 3', 'Supabase', 'Stripe', 'Vercel'],
  },

  'dylan-jordan-real-estate': {
    title: 'Dylan Jordan Real Estate Listing Site',
    description:
      'How the Dylan Jordan listing site works: search homes in Dayton and Liberty County, save and compare them, and ask questions on the listing itself.',
    summary:
      'A listing search for Dayton and Liberty County, with the agent’s own dashboard behind it.',
    sector: 'Real estate',
    business: [
      'Dylan Jordan is an agent with RE/MAX Excellence in Dayton, Texas, working Liberty County and the towns around it.',
      'The site handles both sides of the trade: buyers searching what is on the market, and sellers looking for what a home is worth.',
    ],
    site: [
      {
        title: 'Every town gets a page of its own',
        body: 'Listings are grouped by the towns either side of Dayton, and each area has a page of its own, so a search that starts with a place name lands somewhere useful.',
      },
      {
        title: 'Save, then compare',
        body: 'A buyer keeps the homes worth a second look, saves the search that found them, and puts the shortlist side by side before making a call.',
      },
      {
        title: 'Questions on the listing itself',
        body: 'A question is asked on the home it is about rather than through a contact form, and the agent answers it in the same place.',
      },
      {
        title: 'The agent’s own dashboard',
        body: 'Listings are posted and updated, leads are read, and comments are moderated from a dashboard on the same site, so nothing waits on someone else to publish it.',
      },
    ],
    build: [
      {
        title: 'Two account types, separated in the database',
        body: 'Row-level policies keep a member account and the agent account apart, so what a visitor can reach is decided by Postgres rather than by which screen they found.',
      },
      {
        title: 'Maps that load only when shown',
        body: 'The map library and its tiles are pulled in at the moment a map appears, so a listing list is not paying for a map nobody opened.',
      },
      {
        title: 'Prerendered, sitemap and all',
        body: 'The build writes the sitemap, builds the bundle, and renders the routes to static HTML, so a crawler is handed finished markup instead of an empty shell.',
      },
    ],
    stack: [
      'React 19',
      'React Router 7',
      'Vite 7',
      'Tailwind CSS 3',
      'Supabase',
      'Leaflet',
      'Vercel',
    ],
  },

  'deluxfit-by-angie': {
    title: 'DeluxFit by Angie Booking Site',
    description:
      'How the DeluxFit by Angie site works: a membership paid through Stripe, sessions booked by date and time, a member portal, and a coach dashboard.',
    summary:
      'A personal trainer’s site that sells the membership, books the sessions, and gives members one place to sign in.',
    sector: 'Fitness coaching',
    business: [
      'DeluxFit by Angie is the practice of a certified personal trainer, offering memberships and live one-to-one training, with online coaching coming soon.',
      'Most trainer sites sell a service and then hand the client off to a spreadsheet and a text thread. This one keeps both sides in the same application.',
    ],
    site: [
      {
        title: 'Three ways in, priced',
        body: 'Membership, single sessions, and the live training program each have a page that says what it is. Online coaching is listed with its price and marked coming soon.',
      },
      {
        title: 'The membership is paid on the site',
        body: 'The membership is paid through Stripe. A session is booked by date and time, and ends at a confirmed booking rather than a checkout.',
      },
      {
        title: 'One sign-in for members',
        body: 'A member signs in to the training library, their progress, and their bookings.',
      },
      {
        title: 'The coach works from the same data',
        body: 'The other side of that same data: clients, bookings, staff, and the content on the public pages.',
      },
    ],
    build: [
      {
        title: 'The browser holds no privileged key',
        body: 'Every sensitive write goes through an edge function, so nothing that matters depends on the page asking nicely.',
      },
      {
        title: 'A content library assigned per client',
        body: 'The coach files material by category and media type, sets the access level it needs, and assigns it to named clients. Media lands in a private bucket, reached only through the staff-only function that wrote it.',
      },
    ],
    stack: ['React 19', 'Vite 7', 'Tailwind CSS 3', 'Supabase', 'Stripe', 'Vercel'],
  },

  'faded-barber-shop': {
    title: 'Faded Barber Shop Site, Liberty TX',
    description:
      'How the Faded Barber Shop site works: services, hours, the walk-in day, and booking, on a page that fades from long hair to skin as you scroll.',
    summary:
      'A Main Street barber in Liberty, Texas, on a page that is one continuous fade from top to bottom.',
    sector: 'Barber shop',
    business: [
      'Faded Barber Shop has been on Main Street in Liberty, Texas since 2018. The work is fades taken to skin, low, mid, or high, beard shaping cut to match the head, straight razor shaves, and kids’ cuts.',
      'Tuesday through Thursday runs on appointment and Friday is the walk-in day, which is the single fact most callers are ringing to find out.',
    ],
    site: [
      {
        title: 'The hours answer the phone',
        body: 'Each day carries its own label, appointment or walk-in, so the difference between Thursday and Friday is readable at a glance rather than buried in a sentence.',
      },
      {
        title: 'Booking where the shop already takes it',
        body: 'Appointments open on the booking service the shop uses, with the price and the length of a slot stated before the visitor leaves the page.',
      },
      {
        title: 'Services, taken down by the number',
        body: 'The cuts are laid out as guard numbers rather than as a menu, which is the language the shop already uses.',
      },
      {
        title: 'The shop’s own reviews',
        body: 'A reviews page carries what customers have published about the shop, quoted and attributed.',
      },
    ],
    build: [
      {
        title: 'One continuous fade',
        body: 'Scroll position drives a clipper guard, and a full-screen shader renders a field of hair at that length: long at the top of the page, taken to skin at the bottom. Section markers are guard numbers, so the navigation and the effect are the same scale.',
      },
      {
        title: 'Four effects on one canvas',
        body: 'The scroll fade, the pointer shaving a path through the field, a ray fan taken from the shop’s own sign, and a clipper pass on every route change, all drawn on a single surface rather than four.',
      },
    ],
    stack: ['React 19', 'React Router 7', 'Vite 7', 'WebGL', 'Vercel'],
  },

  'delux-financial-solutions': {
    title: 'Delux Financial Solutions Website',
    description:
      'How the Delux Financial Solutions site works: four credit services compared side by side, an education section, and a Spanish edition of every page.',
    summary:
      'A Houston credit-education practice, published in English and Spanish from one set of pages.',
    sector: 'Financial services',
    business: [
      'Delux L Avello LLC is a credit education and credit-building practice in Houston, Texas. It runs four services: credit building, credit growth, the two together, and support for someone responding to a consumer debt lawsuit.',
      'Consultations are virtual or mobile in person, by appointment. The site states plainly that the practice is not a law firm and does not guarantee outcomes.',
    ],
    site: [
      {
        title: 'Four paths, compared',
        body: 'Each service has a page of its own, and a comparison page puts all four side by side with what each covers and who it suits.',
      },
      {
        title: 'The figures behind a decision',
        body: 'An education section covers what a report holds, the five factors behind a score and the weight each carries, and how utilization is read per card and across every card together.',
      },
      {
        title: 'The engagement, in four stages',
        body: 'From the first consultation through reviewing the credit picture, following a written plan, and continuing as the profile develops.',
      },
      {
        title: 'English and Spanish',
        body: 'Every page is available in both. Switching fetches nothing and keeps the URL where it is.',
      },
    ],
    build: [
      {
        title: 'A page is a page',
        body: 'Each route is its own HTML file, written at build time, so there is no application to boot before the first word is readable.',
      },
      {
        title: 'Translation keyed on the English',
        body: 'Spanish rides along as a lookup keyed by the English string itself, so no page carries translation markup and a phrase written once is translated once. Only the entries a given page uses are inlined into it.',
      },
      {
        title: 'Theme and language before the first paint',
        body: 'Both resolve in an inline script in the head, so a stored choice never arrives as a flash of the other one.',
      },
    ],
    stack: ['React 19', 'React Router 7', 'Vite 7', 'Tailwind CSS 3', 'Vercel'],
  },

  'setx-football': {
    title: 'SETX Football Camp Sign-Up Site',
    description:
      'How the SETX Football Camp site works: camp registration and shirt orders for ages 5 to 12 in Daisetta, with a staff panel that verifies payment.',
    summary:
      'A youth football camp in Daisetta, with the sign-up, the shirt order, and the roster in one place.',
    sector: 'Youth sports',
    business: [
      'SETX Football Camp is a community camp in Daisetta, Liberty County, run over two half-days for kids ages five to twelve. There are no tryouts and no bench, so a camper who has never played gets the same reps as one who has played for years.',
      'The camp states that every coach on the field has cleared a background check, and the drinks and snacks on the sideline are paid for by the local businesses on the sponsor wall.',
    ],
    site: [
      {
        title: 'Register without an account first',
        body: 'A parent fills in the registration and the shirt order without being made to create a login before they can start. Payment comes after sign-up.',
      },
      {
        title: 'A shirt order with a live total',
        body: 'Multiple shirts on one order, with the total updating as sizes are added.',
      },
      {
        title: 'Three days to fix a mistake',
        body: 'A signed-in parent tracks payment status and edits their registration inside a three-day window, with the days remaining counted down on screen.',
      },
      {
        title: 'Built for the morning of the camp',
        body: 'Volunteers verify each payment and work the roster from a role-gated panel, which is what makes check-in on the day survive contact with a queue of parents.',
      },
    ],
    build: [
      {
        title: 'Parents see their own registrations and nothing else',
        body: 'Row-level security in Postgres draws that line, so a parent reading someone else’s registration is not something the interface has to prevent.',
      },
      {
        title: 'Payment where the camp already takes it',
        body: 'The camp takes payment through the service it already uses, and the staff panel is where a payment is marked verified.',
      },
    ],
    stack: [
      'React 19',
      'React Router 7',
      'Create React App',
      'Tailwind CSS 3',
      'Supabase',
      'Vercel',
    ],
  },
}
