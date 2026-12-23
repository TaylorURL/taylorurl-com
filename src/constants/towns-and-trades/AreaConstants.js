import { PORTFOLIO_PROJECTS } from '../portfolio/PortfolioConstants.js'
import { SERVICE_TOWNS } from './ServiceTownConstants.js'

export { SERVICE_TOWNS }

/** A town missing from this map falls back to the area's common trades, so a new town still gets a working page. */
const TRADES_BY_TOWN = {
  Baytown: ['plumbing', 'hvac', 'auto-repair', 'restaurant', 'barber-shop', 'marine-services'],
  Houston: ['real-estate', 'accounting', 'law-firm', 'restaurant', 'hair-salon', 'printing'],
  Pasadena: ['printing', 'auto-repair', 'towing', 'hvac', 'plumbing', 'restaurant'],
  'Deer Park': ['hvac', 'electrical', 'plumbing', 'auto-repair', 'fencing'],
  'La Porte': ['marine-services', 'auto-repair', 'plumbing', 'towing', 'concrete'],
  'Mont Belvieu': ['concrete', 'fencing', 'landscaping', 'hvac', 'storage'],
  Galveston: ['restaurant', 'marine-services', 'towing', 'storage', 'hair-salon'],
  'Texas City': ['marine-services', 'plumbing', 'auto-repair', 'storage', 'concrete'],
  Dickinson: ['marine-services', 'restaurant', 'plumbing', 'landscaping', 'towing'],
  Dayton: ['real-estate', 'fencing', 'concrete', 'landscaping', 'plumbing', 'towing'],
  Huffman: ['fencing', 'landscaping', 'marine-services', 'storage', 'pest-control', 'concrete'],
  Liberty: ['barber-shop', 'hair-salon', 'auto-repair', 'fencing', 'restaurant'],
  Daisetta: ['auto-repair', 'fencing', 'plumbing', 'landscaping', 'restaurant', 'towing'],
}

const COMMON_TRADES = ['plumbing', 'hvac', 'auto-repair', 'restaurant', 'real-estate']

/**
 * A town's own copy; a town with no entry uses the shared copy in `@views/Area`.
 * `client` must be a slug in PortfolioConstants. `search` must not promise a phrase the page doesn't carry.
 */
const TOWN_PROFILES = {
  Baytown: {
    client: 'speedway-146',
    lede: 'Baytown is where I work from. I build for the shops on Garth Road, the trades working off Decker Drive, and the contractors at the plant gates.',
    search:
      'Web design in Baytown, TX for local shops, trades, and contractors. Custom sites built, hosted, and looked after here, with Speedway 146 on TX-146 already live.',
    work: {
      title: 'Speedway 146 sells its own seat time.',
      description:
        'The outdoor go-kart track at 6750 TX-146, open Friday through Sunday. Race tickets, wristbands, and party packages go through a cart and a Stripe checkout, and staff read orders and site traffic from a panel on the same site.',
    },
    local: {
      title: 'Baytown is my own town.',
      counties: ['Harris', 'Chambers'],
      body: [
        'A first meeting here is a drive across town and a look at the place itself, which tends to turn up the details nobody thinks to mention on a call.',
        'The plants along the ship channel run around the clock and so do the crews supplying them, so a fair number of the sites I build here have to answer at hours nobody is in the office. Hours, an address, a number worth tapping, and a booking form carry most of that.',
        'Baytown also sits in two counties, and the city grew out of Goose Creek and Pelly. Those names still turn up in searches, so I put them on the page and match them to the Google Business Profile.',
      ],
      nearby: ['Highlands', 'Cedar Bayou', 'Goose Creek', 'Pelly', 'Channelview', 'Deer Park'],
    },
    close:
      'I work from here, so I can usually come and look at the place this week. Most sites are live in two to four weeks.',
  },

  Houston: {
    client: 'delux-financial-solutions',
    lede: 'Houston is twenty-six miles west on I-10, and the largest market I build in. Websites for the shops, trades, offices, and independent pros working in any part of the city.',
    search:
      'Web design in Houston, TX and Harris County for small businesses in any part of the city. Built and hosted from Baytown. See Delux Financial Solutions, live.',
    work: {
      title: 'Delux Financial Solutions offers both kinds of appointment.',
      description:
        'A Houston credit-education practice, with credit building and financial guidance laid out across its services and education pages. Consultations are virtual or mobile in person, by appointment.',
    },
    local: {
      title: 'Houston is too big to win on the city name alone.',
      counties: ['Harris'],
      body: [
        'Two million people means every keyword with a budget behind it already has an agency on it, so the searches worth having name a part of town and a trade as well as the city. I write the page for the part of Houston a business actually trades in, and the city name sits on it beside that rather than instead of it.',
        'Around Houston, most of the businesses I build for sell by quote rather than off a shelf. A broker wins on the quote sheet, which puts the weight on proof of work and on a form that asks for the detail a price depends on.',
      ],
    },
    close:
      'Tell me which part of Houston the business trades in and what it sells. Most sites are live in two to four weeks.',
  },

  Pasadena: {
    client: 'impressiva-printing',
    lede: 'Pasadena runs along SH 225, west of Baytown on the south side of the ship channel. Websites for the shops, suppliers, and studios working that corridor, and for the ones selling to the street.',
    search:
      'Web design in Pasadena, TX for shops and suppliers along SH-225 and Spencer Highway. Custom sites built and hosted locally. See the Impressiva Printing portal.',
    work: {
      title: 'Impressiva Printing runs its floor through its site.',
      description:
        'A Pasadena print shop for screen printing, embroidery, hats, uniforms, banners, stickers, and business cards. Customers open a job, upload print-ready artwork, approve a proof, and follow the run, and staff work the same pipeline from an admin panel.',
    },
    local: {
      title: 'Most of Pasadena buys through a purchasing office.',
      counties: ['Harris'],
      body: [
        'A lot of what I have built in Pasadena gets read by somebody buying for a plant. Safety supply, machine work, uniforms, signage, and turnaround catering all sell into the corridor along SH 225, and that reader is after capabilities, capacities, certifications, and a way to send a spec.',
        'Impressiva is the clearest case of it. A print job starts with a spec and ends with an invoice, so the site collects the detail a price depends on in the order somebody can actually answer it, and the shop sends back a price.',
        'The city is also big enough that nobody searches the whole of it. Spencer Highway, Red Bluff, Fairmont Parkway, and the Beltway side each pull their own traffic, and I name the stretch a business sits on.',
      ],
      nearby: ['South Houston', 'Deer Park', 'Galena Park', 'Genoa'],
    },
    close:
      'Tell me what the business does and whether it sells to a purchasing office or to the street. Most sites are live in two to four weeks.',
  },

  'Deer Park': {
    lede: 'Deer Park is over the ship channel from Baytown, with SH 225 down the middle of it and Center Street through the older half. Websites for the suppliers and the trades along both.',
    search:
      'Web design in Deer Park, TX for suppliers and trades on SH 225 and Center Street. Built in Baytown, over the ship channel. A plan and a price before any work.',
    opening: {
      client: 'southeast-arbor-care',
      title: 'Southeast Arbor Care works in Deer Park.',
      body: 'It is a tree service out of Pasadena. On the site I built for it, Deer Park has a page of its own about its own trees.',
    },
    local: {
      title: 'Deer Park faces two ways at once.',
      counties: ['Harris'],
      body: [
        'The refinery and chemical gates face SH 225 and the town faces Center Street, and a business here is usually selling to one side or the other. I write the page for whichever it is, in the words that side uses, because a page hedged between the two tends to read as neither.',
        'Supplier sites in Deer Park age badly when they lead with the name of the company they last invoiced. I put the certifications and the scope first instead, because those hold when a plant changes hands.',
        'The town also calls itself the Birthplace of Texas and people search it that way, so it goes on the page next to Deer Park, TX and the towns either side.',
      ],
      nearby: ['La Porte', 'Pasadena', 'Shoreacres', 'Baytown'],
    },
    close:
      'Tell me what the business does and which of the plants it works for, if any. Most sites are live in two to four weeks.',
  },

  'La Porte': {
    lede: 'La Porte is over the Fred Hartman Bridge from Baytown, holding Bayport, Battleground, and Barbours Cut on one side and Sylvan Beach on the other. Websites for the businesses selling to a plant gate, and for the ones out on the water.',
    search:
      'Web design in La Porte, TX for shops and contractors at Bayport, Battleground, and Barbours Cut. Built over the Fred Hartman Bridge. A plan and a price first.',
    opening: {
      client: 'southeast-arbor-care',
      title: 'Salt air gets its own page.',
      body: 'Southeast Arbor Care cuts trees in La Porte. On the site I built for it, the La Porte page covers what salt air does to a canopy.',
    },
    local: {
      title: 'La Porte sells to a gate or to the water.',
      counties: ['Harris'],
      body: [
        'Most of the industrial work in La Porte sells through a badge reader. A purchasing office wants three things inside a minute: what you do, who has approved you, and who to call. Putting those at the top is most of the job.',
        'The city publishes which plant tests its alarm on which day, by name and street address. For half the trades in town that list is the account list, and the site is what gets checked before anyone rings back.',
        'Sylvan Beach and the San Jacinto monument bring a crowd that never goes near a gate. Food, fuel, and retail can be written for that traffic, and it answers to a different set of searches than Fairmont Parkway does.',
      ],
      nearby: ['Shoreacres', 'Morgan’s Point', 'Seabrook', 'Deer Park', 'Bayport', 'Barbours Cut'],
    },
    close:
      'Tell me whether the work is inside the fence line or out on the water. Most sites are live in two to four weeks.',
  },

  'Mont Belvieu': {
    lede: 'Mont Belvieu is fourteen miles up SH 146 from Baytown, on the salt dome holding the largest store of natural gas liquids in the country. Websites for the contractors working the caverns and the trades following Eagle Drive out into Riceland.',
    search:
      'Web design in Mont Belvieu, TX for contractors at the storage caverns and trades building out Eagle Drive. A plan and a price first, fourteen miles down SH 146.',
    opening: {
      title: 'Who hires you, the caverns or the new streets?',
      body: 'A cavern contractor needs pages a buyer on that side can check. A fence or lawn crew needs to be found by somebody on a street off Eagle Drive. Tell me which one you are, and I build for that.',
    },
    local: {
      title: 'Mont Belvieu has caverns on one side and new streets on the other.',
      counties: ['Chambers'],
      body: [
        'Buyers on the cavern side already know the vocabulary, so the technical pages I write for them use it instead of explaining it. The Mont Belvieu price is what American propane and butane trade against, and a site pitched at a general audience reads like it came from out of town.',
        'The other half of the work follows Eagle Drive, where most of the new building is. Fencing, concrete, dirt work, roofing, and lawn crews are competing on search out in Riceland long before there is a sign on the road.',
        'Where SH 146 meets I-10 there is fuel, hotels, and drive-through food, while the town itself sits south of that on FM 1942. A search made at seventy miles an hour and one made from a driveway want different pages, and running both usually beats splitting the difference.',
      ],
      nearby: ['Cove', 'Barbers Hill', 'Old River-Winfree', 'Anahuac', 'Baytown'],
    },
    close:
      'Tell me whether the business sells to the caverns or to the neighborhoods. Most sites are live in two to four weeks.',
  },

  Galveston: {
    lede: 'Galveston is down SH 146 and over the causeway from Baytown. Websites for the shops on the Strand, the trades along the Seawall, and the operators working the harbor.',
    search:
      'Web design in Galveston, TX for Strand shops, Seawall trades, and the marine and rental businesses on the island. A plan and a price before any work starts.',
    opening: {
      client: 'dickinson-bayou-fleeting',
      title: 'Work on the water starts with a phone call.',
      body: 'Dickinson Bayou Fleeting works Galveston Bay, and Galveston is in its reach. On the site I built for it, the phone number is one tap away on every screen.',
    },
    local: {
      title: 'Galveston has two markets, and a third that runs all year.',
      counties: ['Galveston'],
      body: [
        'The Strand is Galveston’s harbor-side historic block and the Seawall is ten miles of Gulf front and beach access. They are separate markets with separate searches, and a page that claims both vaguely tends to rank for neither.',
        'Anything seasonal needs hours, prices, and an open-or-closed notice the owner can change from a phone in a minute. A rental books solid in July, sits empty in February, and has hurricane season sitting on the peak of it.',
        'UTMB runs four hospitals and a national laboratory on the island, which is a year-round market the beach calendar never touches. Where a business sells to somebody on that payroll, or to a family visiting somebody in its care, I say so on the page.',
      ],
      nearby: ['Pelican Island', 'Jamaica Beach', 'Bolivar Peninsula', 'Texas City', 'La Marque'],
    },
    close:
      'Tell me whether the season carries the business or the whole year does. Most sites are live in two to four weeks.',
  },

  'Texas City': {
    lede: 'Texas City sits at the top of Galveston Bay, with the refineries along Loop 197 and the dike running five miles out into the water. Websites for the contractors, the marine trades, and the shops on Palmer Highway inside the loop.',
    search:
      'Web design in Texas City, TX for refinery contractors, marine trades, and shops on Palmer Highway. A plan and a price before any work, from the top of the bay.',
    opening: {
      client: 'dickinson-bayou-fleeting',
      title: 'Barge operators compare yards by the month.',
      body: 'Dickinson Bayou Fleeting names Texas City in the reach of its two yards. The site I built for it states both monthly rates, so an operator can do the comparison there.',
    },
    local: {
      title: 'Texas City works to a plant schedule.',
      counties: ['Galveston'],
      body: [
        'Marathon and Valero are the two refineries in Texas City, and they award the contracting that keeps them turning on capability and safety record. I put both near the top of the page, because that is the part anyone checks.',
        'A turnaround arrives in a hurry and goes to whoever answers. Scope, certifications, crew size, and how fast a crew can mobilize belong on the page in plain numbers, because a contact form and a promise to reply inside two business days lose that work.',
        'The port has a terminal railway of its own, so freight, storage, and repair businesses here quote against a rail schedule about as often as a road one. The site is where a shipper checks whether you can meet it.',
      ],
      nearby: ['La Marque', 'Bayou Vista', 'Hitchcock', 'Santa Fe', 'Dickinson', 'Galveston'],
    },
    close:
      'Tell me how much of the work moves by rail or by water. Most sites are live in two to four weeks.',
  },

  Dayton: {
    client: 'dylan-jordan-real-estate',
    lede: 'Dayton is up SH 146 from Baytown, where US-90 crosses SH 321 and the Grand Parkway now clips the edge of town. Websites for the trades and the agents working Liberty County.',
    search:
      'Web design in Dayton, TX and Liberty County for trades and agents working US-90 and SH-321. Built and hosted nearby. See the Dylan Jordan listing site.',
    work: {
      title: 'Dylan Jordan lists Dayton and seven towns either side.',
      description:
        'A RE/MAX Excellence agent working Liberty County. Buyers search by town across eight of them, Dayton, Liberty, Cleveland, and Hardin included, save what is worth a second look, and compare a shortlist before calling. Listings, leads, and questions are worked from a dashboard on the same site.',
    },
    local: {
      title: 'In Dayton the county name outranks the city name.',
      counties: ['Liberty'],
      body: [
        'A Dayton business whose site says Houston is competing with every firm inside the Beltway and ranking against none of them. Liberty County, Dayton, and the towns either side are what people actually type.',
        'The listing site I built here is the clearest case: buyers search across eight towns at once, so I built the pages for somebody who has never driven through Dayton.',
        'The Grand Parkway put the town inside a commute it was not in before, and subdivisions are arriving faster than the trades that service them. A household three weeks into a new build has nobody to ask, so they search, and the first credible name tends to get the call.',
      ],
      nearby: ['Liberty', 'Cleveland', 'Hardin', 'Ames', 'Kenefick', 'Huffman'],
    },
    close:
      'Tell me which of the towns around Dayton the business works in. Most sites are live in two to four weeks.',
  },

  Huffman: {
    client: 'compound-scale-services',
    lede: 'Huffman is unincorporated Harris County, at the corner of FM 1960 and FM 2100. Websites for the businesses here, which have no downtown block to put a sign on and get found by search instead.',
    search:
      'Web design in Huffman, TX at FM 1960 and FM 2100. Custom sites for businesses with no storefront to be seen from. See Compound Industrial Scale Services, live.',
    work: {
      title: 'Compound Industrial Scale Services runs a parts counter online.',
      description:
        'Calibration, repair, preventive maintenance, and installation for industrial weighing equipment, out of Huffman. Every part in the catalog has a page of its own, and a customer collects what they need into a quote list that reaches sales carrying the make, model, and capacity of the scale it belongs to.',
    },
    local: {
      title: 'Huffman has no storefront to be seen from.',
      counties: ['Harris'],
      body: [
        'There is no city hall here and no municipal directory, so whatever the site says is what the town says about the business, and the Google Business Profile is standing in for a sign on a road. I set the two up together and keep the details matching.',
        'Houston is twenty-five miles out, far enough that people look locally first and near enough that they will drive in when nobody local answers. Ranking locally and answering quickly are the same piece of work.',
        'Work around Lake Houston moves with the weather, so boats, docks, trailers, and land clearing all have a season. A site somebody can change themselves catches that while it is being searched for.',
      ],
      nearby: ['Atascocita', 'Crosby', 'Barrett', 'Kingwood', 'Dayton'],
    },
    close:
      'Tell me what the business does and how far out from Huffman it travels. Most sites are live in two to four weeks.',
  },

  Liberty: {
    client: 'faded-barber-shop',
    lede: 'Liberty is the county seat, thirty-three miles up SH 146, where 146 and US-90 run as one street through the middle of town. Websites for the shops around the square and the trades working the river bottom past it.',
    search:
      'Web design in Liberty, TX, the county seat where US-90 and SH 146 meet. Custom sites for local shops and trades. See the Faded Barber Shop site on Main Street.',
    work: {
      title: 'Faded Barber Shop puts the walk-in day where people look for it.',
      description:
        'A Main Street barber open since 2018, taking fades to skin, shaping beards to the head, and doing straight razor work. Every day carries its own label, appointment or walk-in, which is the single fact most callers ring to find out.',
    },
    local: {
      title: 'The four questions a Liberty shop gets asked.',
      counties: ['Liberty'],
      body: [
        'Are you open, do you take walk-ins, do you come out this far, what does it start at? Every trade in Liberty gets asked those before anything else, so I answer all four at the top of the page and build the rest of it underneath.',
        'Around the square the title companies, abstractors, surveyors, and attorneys all work from the same county records, and their customers search the county name as much as the town. Professional services here rank on both.',
        'Further out, the Trinity sets the calendar for restoration, elevation, septic, and dirt work, which all move when the water does. A site for that work has to be able to say so the week it matters.',
      ],
      nearby: ['Dayton', 'Hardin', 'Ames', 'Hull', 'Daisetta', 'Cleveland'],
    },
    close:
      'Tell me what the business does and how far out it travels. Most sites are live in two to four weeks.',
  },

  Dickinson: {
    client: 'dickinson-bayou-fleeting',
    lede: 'Dickinson sits on the bayou that runs out to Galveston Bay, between Houston and the island. Websites for the marine trades and the shops along Highway 3 and FM 517.',
    search:
      'Web design in Dickinson, TX for marine trades and the shops along Highway 3 and FM 517. Built and hosted locally. See the Dickinson Bayou Fleeting site.',
    work: {
      title: 'Dickinson Bayou Fleeting lets the dock by the month.',
      description:
        'Two five-acre gated yards on Galveston Bay and the Gulf Intracoastal Waterway, their monthly rates on the page rather than behind a quote form, and the shore crew that comes with either one. Black and white and deliberately light, because the site gets opened on a phone with one bar while somebody is standing on a dock.',
    },
    local: {
      title: 'Built to open on a Dickinson dock.',
      counties: ['Galveston'],
      body: [
        'The fleeting site is built the way most of the marine work along Dickinson Bayou has to be. Somebody opens it outside with a job to move, on whatever signal the phone can get, so capability, capacity, and a number that dials are the page. How much that page weighs decides whether the inquiry happens at all.',
        'Houston is twenty-eight miles northwest and Galveston nineteen southeast, which puts a business here inside both markets already. San Leon and Bacliff share the trades, the docks, and the search results, so naming them is what keeps a business visible to the people nearest the water.',
      ],
      nearby: ['San Leon', 'Bacliff', 'League City', 'Kemah', 'Santa Fe', 'Texas City'],
    },
    close:
      'Tell me what the business does, on the water or off it. Most sites are live in two to four weeks.',
  },

  Daisetta: {
    client: 'setx-football',
    lede: 'Daisetta is under a thousand people in Liberty County, so a business here competes for the same searches as towns twenty miles away. Websites written to reach all of them.',
    search:
      'Web design in Daisetta, TX and the Hull-Daisetta side of Liberty County. Sites that rank across a county, not one street. See the SETX Football sign-up site.',
    work: {
      title: 'SETX Football takes the sign-up, the shirt order, and the roster.',
      description:
        'A two-day community camp in Daisetta for kids five to twelve, with no tryouts and no bench. Parents register and order shirts without being made to create a login first, pay after they sign up, then track payment and edit inside a three-day window. Volunteers verify payments and work the roster from a staff panel.',
    },
    local: {
      title: 'A Daisetta page has to cover a county.',
      counties: ['Liberty'],
      body: [
        'The customers are in Liberty, Hull, Devers, and Hardin as much as in town, so I name those places on the page and the search finds it there. The school district joins Hull and Daisetta and people search for either, so both names go on one page rather than two.',
        'A camp, a team, or a name on a sponsor wall is how a good deal of local advertising works out here. The site is where that name leads, and it has to be worth arriving at when it does.',
      ],
      nearby: ['Hull', 'Liberty', 'Devers', 'Hardin', 'Ames', 'Cleveland'],
    },
    close:
      'Tell me how far across Liberty County the business reaches. Most sites are live in two to four weeks.',
  },
}

/**
 * @param {string} name A town name.
 * @returns {string} The slug its page answers to, e.g. `the-woodlands`.
 */
export function townSlug(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

// Towns where a client works that the service list doesn't name, so live work always has a page.
const CLIENT_TOWNS = [...new Set(PORTFOLIO_PROJECTS.map(project => project.town).filter(Boolean))]

/**
 * Every town with a page: service-area order, then the order clients appear in the portfolio.
 * `profile` is null for a town on the shared copy.
 */
export const AREAS = [
  ...SERVICE_TOWNS,
  ...CLIENT_TOWNS.filter(town => !SERVICE_TOWNS.includes(town)),
].map(name => ({
  name,
  slug: townSlug(name),
  trades: TRADES_BY_TOWN[name] || COMMON_TRADES,
  profile: TOWN_PROFILES[name] || null,
}))

/**
 * @param {string} slug A path segment under `/areas`.
 * @returns {object | null} The town, or null for a slug no town answers to.
 */
export function areaBySlug(slug) {
  return AREAS.find(area => area.slug === slug) || null
}

/**
 * The client sites in a town, the profile's lead first, then entries that list the town in `alsoIn`.
 *
 * @param {string} name A town name.
 * @returns {Array<object>} Matching portfolio entries; empty when none.
 */
export function workInTown(name) {
  const featured = TOWN_PROFILES[name]?.client
  const here = project => project.town === name
  const reaches = project => project.alsoIn?.includes(name)
  const rank = project => (project.slug === featured ? 0 : here(project) ? 1 : 2)
  return PORTFOLIO_PROJECTS.filter(
    project => project.slug === featured || here(project) || reaches(project)
  ).sort((a, b) => rank(a) - rank(b))
}

/** The clients that trade in a town: `workInTown` without the ones that only reach it. */
export function clientsIn(name) {
  const featured = TOWN_PROFILES[name]?.client
  return workInTown(name).filter(project => project.town === name || project.slug === featured)
}

/**
 * The one site a town with no client leads with: a matching trade in a nearby named town, then a matching
 * trade anywhere, then a named town, then the best-scoring site.
 *
 * @param {object} area An entry from `AREAS`.
 * @returns {object | null} A portfolio entry, or null where there are none.
 */
export function workNear(area) {
  const clients = PORTFOLIO_PROJECTS.filter(project => project.town && project.kind === 'client')
  const named = new Set(TOWN_PROFILES[area.name]?.local?.nearby || [])
  const best = pool => [...pool].sort((a, b) => b.pagespeed.mobile - a.pagespeed.mobile)[0] || null

  const inTrade = clients.filter(project =>
    project.trades.some(trade => area.trades.includes(trade))
  )

  // A neighbouring town is represented by whatever its own page leads with,
  // so the two pages agree about what the work there is.
  const nextDoor = [...named].map(town => workInTown(town)[0]).filter(Boolean)

  return (
    best(inTrade.filter(project => named.has(project.town))) ||
    best(inTrade) ||
    best(nextDoor) ||
    best(clients)
  )
}
