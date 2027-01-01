/**
 * `picture` is a client's portfolio slug, for a group where no trade has a client of its own.
 * Each `trades` id is a TradeConstants id and its page slug. Imports no trade data: the route table
 * reads this under plain Node, where aliases and icon components don't resolve.
 */
export const INDUSTRY_GROUPS = [
  {
    id: 'home-trades',
    name: 'Home and Property',
    picture: 'southeast-arbor-care',
    summary:
      'Work that arrives at an address. Everything turns on whether the site says where you go and takes a request with enough in it to price.',
    trades: [
      'plumbing',
      'hvac',
      'electrical',
      'roofing',
      'fencing',
      'concrete',
      'landscaping',
      'pest-control',
      'storage',
    ],
  },
  {
    id: 'automotive-industrial',
    name: 'Automotive and Industrial',
    summary:
      'Shops, yards, and fleets. Pricing and capability in the open, with fleet accounts handled apart from walk-ins.',
    trades: ['auto-repair', 'towing', 'marine-services', 'printing'],
  },
  {
    id: 'personal-services',
    name: 'Personal Services',
    summary:
      'Appointment businesses. A chair or a slot booked from a phone at any hour, with the price list and the hours stated before anyone calls.',
    trades: ['barber-shop', 'hair-salon', 'fitness', 'dentist', 'chiropractor'],
  },
  {
    id: 'professional-services',
    name: 'Professional Services',
    summary:
      'Practices judged on credibility before contact. Each area of work on its own page, and inquiries screened before they reach the desk.',
    trades: ['law-firm', 'accounting', 'real-estate'],
  },
  {
    id: 'food-hospitality',
    name: 'Food and Hospitality',
    summary:
      'A menu that is current on a phone, ordering and delivery links that go straight through, and a table held without a phone call.',
    trades: ['restaurant'],
  },
]

/** Every industry slug, in the order the index lays the groups out. */
export const INDUSTRY_SLUGS = INDUSTRY_GROUPS.flatMap(group => group.trades)
