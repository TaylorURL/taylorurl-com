/* A made-up site for each trade. Every business, price, number and plan here is an example, and the
   frame it is drawn in says so.

   `parts` answers the trade's four `needs` in TradeConstants, in the same order, one part each:
     bar     a strip across the top
     photo   the caption on the picture
     button  the main button
     prices  rows of a name and a figure
     list    short rows, numbered when `steps` is set
     form    fields and a button
     shots   small pictures from TradeShotConstants, each with its caption
     map     this trade's map from TradeShotConstants, and a line under it
   `look` is the ground, the ink on it, the button, the ink on that. */

const bar = text => ({ kind: 'bar', text })
const photo = text => ({ kind: 'photo', text })
const button = text => ({ kind: 'button', text })
const prices = (title, rows) => ({ kind: 'prices', title, rows })
const list = (title, rows, steps = false) => ({ kind: 'list', title, rows, steps })
const form = (title, rows, send) => ({ kind: 'form', title, rows, send })
const shots = (title, rows) => ({ kind: 'shots', title, rows })
const map = (title, text) => ({ kind: 'map', title, text })

const EXAMPLES = {
  plumbing: {
    who: 'a plumbing company',
    name: 'Your Plumbing Company',
    headline: 'Water where it shouldn’t be?',
    menu: ['Leaks', 'Water heaters', 'Drains'],
    button: 'Call us now',
    look: ['#0d3b4a', '#ffffff', '#ffffff', '#0d3b4a'],
    parts: [
      bar('Burst pipe? Call (281) 555-0110, day or night'),
      list('Where we go', ['Baytown', 'Highlands', 'Crosby', 'La Porte']),
      shots('Finished jobs', [
        ['sink', 'New trap'],
        ['heater', 'New water heater'],
      ]),
      form('Get a quote', ['Address', 'What’s leaking?'], 'Send it'),
    ],
  },
  hvac: {
    who: 'an HVAC company',
    name: 'Your Air Company',
    headline: 'Cold air by tonight.',
    menu: ['Repair', 'New units', 'Plans'],
    button: 'Book a visit',
    look: ['#a33a1c', '#ffffff', '#ffffff', '#8a2c12'],
    parts: [
      form('Book a visit', ['No cool, or a tune-up?', 'Address'], 'Send it'),
      form('The yearly plan', ['Two tune-ups, filters included', 'Address'], 'Sign me up'),
      prices('A new unit, by the month', [
        ['3 ton', '$129'],
        ['4 ton', '$149'],
      ]),
      photo('“Cold by supper.” The owner’s review, on their new unit'),
    ],
  },
  electrical: {
    who: 'an electrical company',
    name: 'Your Electric Company',
    headline: 'The lights are on us.',
    menu: ['Panels', 'Rewires', 'Generators'],
    button: 'Get an estimate',
    look: ['#1b2450', '#ffffff', '#f2914a', '#111838'],
    parts: [
      bar('Licensed and insured. License 00000'),
      list('Each job has its own page', ['New panels', 'Rewires', 'Generators']),
      button('No power? (281) 555-0111'),
      form('Get an estimate', ['Photo of the panel', 'Address'], 'Send it'),
    ],
  },
  roofing: {
    who: 'a roofing company',
    name: 'Your Roofing Company',
    headline: 'Hail last night? Start here.',
    menu: ['Storm', 'Replace', 'Our roofs'],
    button: 'Book an inspection',
    look: ['#3b424c', '#ffffff', '#e8875f', '#1f242b'],
    parts: [
      list('Your claim', ['We look at the roof', 'We meet the adjuster', 'We put it on'], true),
      photo('Baker Road. Before on the left, after on the right'),
      form('Free inspection', ['Address', 'Best time'], 'Book it'),
      prices('How long it’s covered', [
        ['Shingle', '25 years'],
        ['Metal', '40 years'],
      ]),
    ],
  },
  fencing: {
    who: 'a fence company',
    name: 'Your Fence Company',
    headline: 'Good fences, priced by the foot.',
    menu: ['Wood', 'Iron', 'Chain link'],
    button: 'Price my fence',
    look: ['#27452f', '#ffffff', '#e0a468', '#1b2f20'],
    parts: [
      prices('By the foot', [
        ['Cedar', '$32'],
        ['Iron', '$45'],
        ['Chain link', '$18'],
      ]),
      shots('Fences we built', [
        ['wood', 'Wood, 6 ft'],
        ['chain', 'Chain link, 5 ft'],
        ['iron', 'Iron, 4 ft'],
      ]),
      form('Measure it', ['Feet of fence', 'How many gates?'], 'Price it'),
      bar('Building two weeks out'),
    ],
  },
  concrete: {
    who: 'a concrete company',
    name: 'Your Concrete Company',
    headline: 'Poured once. Poured right.',
    menu: ['Driveways', 'Slabs', 'Patios'],
    button: 'Price my slab',
    look: ['#e4e4e0', '#23282e', '#23282e', '#ffffff'],
    parts: [
      shots('Finished work', [
        ['driveway', 'Driveway'],
        ['slab', 'Slab'],
        ['patio', 'Patio'],
      ]),
      prices('By the square foot', [
        ['Driveway', '$9'],
        ['Patio', '$10'],
        ['Stamped', '$14'],
      ]),
      list('After we pour', ['Rain moves the day', 'Walk on it in 1 day', 'Park on it in 7']),
      form('Get a quote', ['Length and width', 'Photo'], 'Send it'),
    ],
  },
  landscaping: {
    who: 'a lawn company',
    name: 'Your Lawn Company',
    headline: 'Your yard, cut every week.',
    menu: ['Mowing', 'Beds', 'Cleanups'],
    button: 'Start next week',
    look: ['#dcebd2', '#173a26', '#173a26', '#ffffff'],
    parts: [
      prices('Pick a pace', [
        ['Every week', '$40'],
        ['Every two', '$55'],
        ['Once', '$90'],
      ]),
      shots('Beds we planted', [
        ['spring', 'April'],
        ['fall', 'October'],
      ]),
      form('Start service', ['Address', 'Card on file'], 'Start'),
      map('Where we cut', 'Streets on the line are on the route.'),
    ],
  },
  'pest-control': {
    who: 'a pest control company',
    name: 'Your Pest Company',
    headline: 'Bugs out. Kids back in.',
    menu: ['Plans', 'Pests', 'Safety'],
    button: 'Pick a day',
    look: ['#214a43', '#ffffff', '#ffffff', '#214a43'],
    parts: [
      prices('Two ways to do it', [
        ['Every 3 months', '$95'],
        ['One time', '$175'],
      ]),
      list('What we treat', ['Roaches', 'Termites', 'Fire ants', 'Mosquitoes']),
      form('Pick a day', ['Address', 'Which day?'], 'Book it'),
      list('Kids and pets', [
        'Yard spray: off until it dries',
        'Bait: in locked boxes',
        'Indoors: back in 4 hours',
      ]),
    ],
  },
  storage: {
    who: 'a storage business',
    name: 'Your Storage Units',
    headline: 'Move in tonight.',
    menu: ['Sizes', 'Gate hours', 'Map'],
    button: 'Rent a unit',
    look: ['#a94a1f', '#ffffff', '#20242b', '#ffffff'],
    parts: [
      prices('Empty right now', [
        ['5 by 10', '$55'],
        ['10 by 10', '$85'],
        ['10 by 20', '$140'],
      ]),
      form('Rent it now', ['Size', 'Card'], 'Get my gate code'),
      bar('Gate open 5 in the morning to 11 at night'),
      map('Find your unit', 'In at the gate. Building B is the second one.'),
    ],
  },
  'auto-repair': {
    who: 'an auto repair shop',
    name: 'Your Auto Shop',
    headline: 'Fixed right. Told straight.',
    menu: ['Services', 'Fees', 'Fleet'],
    button: 'Book a bay',
    look: ['#26303a', '#ffffff', '#e8875f', '#1c242c'],
    parts: [
      form('Book a bay', ['What do you drive?', 'Which day?'], 'Book it'),
      prices('What it costs', [
        ['Diagnostic', '$95'],
        ['Brakes, per axle', '$220'],
        ['Oil change', '$60'],
      ]),
      shots('Your inspection, by text', [['brakes', 'Front brakes, with a photo']]),
      list('Fleet accounts', ['PO numbers', 'Monthly billing']),
    ],
  },
  towing: {
    who: 'a towing company',
    name: 'Your Towing Company',
    headline: 'Stuck? We’re rolling.',
    menu: ['Tow', 'Winch', 'Rates'],
    button: 'Call for a truck',
    look: ['#262b58', '#ffffff', '#ff9d5c', '#1c2036'],
    parts: [
      button('Call (281) 555-0112'),
      list('30 minutes to', ['I-10', 'SH 146', 'SH 225']),
      prices('Rates', [
        ['Hook-up', '$95'],
        ['Per mile', '$4'],
        ['Storage, a day', '$25'],
      ]),
      form('Send a truck', ['Use my location', 'Does it roll?'], 'Send it'),
    ],
  },
  'marine-services': {
    who: 'a marine company',
    name: 'Your Marine Company',
    headline: 'A boat when you need one.',
    menu: ['Fleet', 'Docks', 'Papers'],
    button: 'Call dispatch',
    look: ['#f1f5f6', '#12293a', '#12293a', '#ffffff'],
    parts: [
      list('The fleet', ['Two push boats', 'One crew boat', 'Four deck barges']),
      map('Where we are', 'The dock is on the bayou. The terminal is on the bay.'),
      button('Dispatch: (281) 555-0113'),
      list('Papers', ['Insurance', 'Vessel documents', 'Safety record']),
    ],
  },
  printing: {
    who: 'a print shop',
    name: 'Your Print Shop',
    headline: 'On a shirt by Friday.',
    menu: ['Shirts', 'Signs', 'Cards'],
    button: 'Send your art',
    look: ['#c8281e', '#ffffff', '#1f1b1a', '#ffffff'],
    parts: [
      form('Get a quote', ['Your artwork', 'How many?'], 'Send it'),
      prices('Shirts, each', [
        ['24', '$12'],
        ['72', '$9'],
        ['144', '$7'],
      ]),
      form('Your proof is ready', ['Any changes?'], 'Approve it'),
      list('Your order', ['Proof approved', 'On the press', 'Ready to pick up'], true),
    ],
  },
  'barber-shop': {
    who: 'a barber shop',
    name: 'Your Barber Shop',
    headline: 'Sit down. Look sharp.',
    menu: ['Cuts', 'Barbers', 'Book'],
    button: 'Book a chair',
    look: ['#131417', '#ffffff', '#ffffff', '#131417'],
    parts: [
      form('Book a chair', ['Which barber?', 'What time?'], 'Book it'),
      prices('The cut list', [
        ['Skin fade', '$30'],
        ['Beard trim', '$15'],
        ['Kids’ cut', '$18'],
      ]),
      bar('Walk-ins all day Friday and Saturday, 9 to 6'),
      shots('Out of the chair', [
        ['fade', 'Skin fade'],
        ['beard', 'Beard trim'],
      ]),
    ],
  },
  'hair-salon': {
    who: 'a hair salon',
    name: 'Your Salon',
    headline: 'Color you’ll want to keep.',
    menu: ['Stylists', 'Color', 'Gallery'],
    button: 'Pick your stylist',
    look: ['#4a1f3d', '#ffffff', '#f0b7a4', '#3a1530'],
    parts: [
      form('Book a stylist', ['Who do you see?', 'What for?'], 'Book it'),
      prices('Cut and color', [
        ['Cut', '$55'],
        ['Root touch-up', '$85'],
        ['Balayage', '$180'],
      ]),
      shots('Out of the chair', [
        ['copper', 'Copper'],
        ['balayage', 'Balayage'],
        ['black', 'Gloss black'],
      ]),
      form('Hold four hours', ['$50 deposit'], 'Pay it'),
    ],
  },
  fitness: {
    who: 'a gym',
    name: 'Your Gym',
    headline: 'Show up. Pick it up.',
    menu: ['Classes', 'Prices', 'Coaches'],
    button: 'Book a session',
    look: ['#1c1f26', '#ffffff', '#ff8a70', '#1c1f26'],
    parts: [
      list('Today', ['6:00 Strength', '9:00 Mobility', '5:30 Strength']),
      prices('Buy a block', [
        ['Ten sessions', '$450'],
        ['A month', '$79'],
      ]),
      shots('One member', [
        ['january', 'January 6'],
        ['june', 'June 2'],
      ]),
      form('Sign the waiver', ['Your name', 'Any injuries?'], 'Sign it'),
    ],
  },
  dentist: {
    who: 'a dental office',
    name: 'Your Dental Office',
    headline: 'New here? Come on in.',
    menu: ['New patients', 'Insurance', 'Care'],
    button: 'Ask for a time',
    look: ['#ffffff', '#123f3d', '#1b716c', '#ffffff'],
    parts: [
      form('New patient form', ['Your name', 'Medicines you take'], 'Done'),
      list('Insurance we take', ['Your first plan', 'Your second plan', 'Your third plan']),
      form('Ask for a time', ['Cleaning, crown or pain?', 'Which day?'], 'Ask'),
      bar('Knocked a tooth out? Read this first, then call'),
    ],
  },
  chiropractor: {
    who: 'a chiropractic clinic',
    name: 'Your Clinic',
    headline: 'Tell us where it hurts.',
    menu: ['Back', 'Neck', 'Prices'],
    button: 'Book a first visit',
    look: ['#1f4f63', '#ffffff', '#ffffff', '#1f4f63'],
    parts: [
      form('Before your visit', ['Where does it hurt?', 'Since when?'], 'Send it'),
      list('What we treat', ['Sciatica', 'Whiplash', 'Headaches']),
      button('Book a first visit'),
      prices('A visit costs', [
        ['Insurance', 'Your copay'],
        ['Cash', '$60'],
      ]),
    ],
  },
  'law-firm': {
    who: 'a law firm',
    name: 'Your Law Firm',
    headline: 'Tell us what happened.',
    menu: ['Injury', 'Family', 'Estates'],
    button: 'Ask for a consultation',
    look: ['#f3eee2', '#2a2320', '#7a3a2a', '#ffffff'],
    parts: [
      list('What we take', ['Injury', 'Family', 'Wills and estates']),
      form('Ask for a consultation', ['What kind of case?', 'Who’s on the other side?'], 'Ask'),
      list('On the injury page', ['What each case ended in', 'What the client said']),
      bar('Write to us privately. A lawyer reads it, not an inbox'),
    ],
  },
  accounting: {
    who: 'an accounting office',
    name: 'Your Accounting Office',
    headline: 'Your books, kept.',
    menu: ['Taxes', 'Books', 'Payroll'],
    button: 'Book a consultation',
    look: ['#e6eee9', '#1d3a33', '#1d3a33', '#ffffff'],
    parts: [
      prices('Three services', [
        ['Tax return', '$350'],
        ['Books, monthly', '$250'],
        ['Payroll, monthly', '$120'],
      ]),
      form('Send your papers', ['W-2s and 1099s'], 'Upload'),
      list('Due April 15. Bring', ['Last year’s return', 'W-2s and 1099s', 'Your ID']),
      form('Book a consultation', ['Which service?', 'Which day?'], 'Book it'),
    ],
  },
  'real-estate': {
    who: 'a real estate office',
    name: 'Your Real Estate Office',
    headline: 'The house, before the portal.',
    menu: ['Homes', 'Towns', 'Saved'],
    button: 'Search homes',
    look: ['#23395c', '#ffffff', '#ffffff', '#23395c'],
    parts: [
      form('Search homes', ['Which town?', 'Up to how much?'], 'Search'),
      prices('Side by side', [
        ['Oak Street', '3 bed, 2 bath'],
        ['Pine Street', '4 bed, 2 bath'],
      ]),
      button('Text us about this house'),
      list('A page for each neighborhood', ['Old Town', 'Lakeside', 'North End']),
    ],
  },
  restaurant: {
    who: 'a restaurant',
    name: 'Your Restaurant',
    headline: 'Supper’s on.',
    menu: ['Menu', 'Order', 'Tables'],
    button: 'See tonight’s menu',
    look: ['#5a231c', '#ffffff', '#ffd9ad', '#421611'],
    parts: [
      prices('Tonight', [
        ['Fried catfish', '$16'],
        ['Gumbo', '$12'],
        ['Pecan pie', '$6'],
      ]),
      list('Order in', ['Pick it up', 'DoorDash', 'Uber Eats']),
      bar('Kitchen closes at 9. Closed Christmas Day'),
      form('Hold a table', ['How many?', 'What time?'], 'Hold it'),
    ],
  },
}

/** The made-up site for a trade, by its page's slug. */
export function exampleFor(slug) {
  return EXAMPLES[slug]
}
