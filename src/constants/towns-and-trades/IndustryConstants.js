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
      'Work that happens at the customer’s address. The site has to say where you go and take a request with enough in it to price.',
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
      'Shops, yards, and fleets. Pricing and capability are in the open, and fleet accounts are handled apart from walk-ins.',
    trades: ['auto-repair', 'towing', 'marine-services', 'printing'],
  },
  {
    id: 'personal-services',
    name: 'Personal Services',
    summary:
      'Appointment businesses. Customers book a chair or a slot from a phone at any hour, and can see the prices and hours before they call.',
    trades: ['barber-shop', 'hair-salon', 'fitness', 'dentist', 'chiropractor'],
  },
  {
    id: 'professional-services',
    name: 'Professional Services',
    summary:
      'Practices people judge before they get in touch. Each area of work gets its own page, and inquiries are screened before they reach the desk.',
    trades: ['law-firm', 'accounting', 'real-estate'],
  },
  {
    id: 'food-hospitality',
    name: 'Food and Hospitality',
    summary:
      'A menu that stays current on a phone, ordering and delivery links that go straight through, and a table held without a phone call.',
    trades: ['restaurant'],
  },
]

/** Every industry slug, in the order the index lays the groups out. */
export const INDUSTRY_SLUGS = INDUSTRY_GROUPS.flatMap(group => group.trades)
