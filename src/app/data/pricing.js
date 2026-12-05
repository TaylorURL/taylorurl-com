/**
 * The price, held once.
 *
 * The configurator's price step, the pricing page, and the care page all state
 * the same two figures and the same four things the monthly pays for, so all
 * three read them from here and a figure cannot move on one page and stay put
 * on the others. `PRICE_OFFERS` is the same pair as JSON-LD, for the pages that
 * publish the offer to search engines.
 *
 * Both figures are where a project starts rather than what every project
 * costs. Most land here; a larger build costs more, and the number is settled
 * before any work begins. Every surface states the floor, so a quote above it
 * is a conversation rather than a contradiction of the page.
 */
export const BUILD_PRICE = '$1,000'
export const MONTHLY_PRICE = '$99'

/**
 * The same two figures in cents, which is the only unit a card reader accepts.
 *
 * Kept beside the strings above rather than derived from them: a figure parsed
 * out of its own display text inherits every comma, currency sign and space
 * that text ever grows, and the failure is a charge for the wrong amount. They
 * are checked against each other instead, so the two cannot drift apart
 * without the suite refusing.
 */
export const BUILD_PRICE_CENTS = 100000
export const MONTHLY_PRICE_CENTS = 9900

/** The word that marks both figures as a floor wherever they are shown. */
export const PRICE_PREFIX = 'From'

export const PRICE_FIGURES = [
  {
    amount: BUILD_PRICE,
    prefix: PRICE_PREFIX,
    term: 'Up Front',
    note: 'The build, paid once, before the work begins.',
  },
  {
    amount: MONTHLY_PRICE,
    prefix: PRICE_PREFIX,
    term: 'A Month',
    note: 'Everything the site needs after that, for as long as it runs.',
  },
]

/** What the two figures are: a starting point, and what moves a project above it. */
export const PRICE_BASIS =
  'That is where a site starts, and it is what most of them cost. More pages, a booking tool, or a shop pushes it up. You see that number and agree to it before any work begins.'

export const MONTHLY_COVERS = [
  {
    title: 'Maintenance',
    body: 'Hosting, backups, updates, and security handled without being asked.',
  },
  {
    title: 'Changes Any Time',
    body: 'New photos, new prices, a new page. There is no fee for a change.',
  },
  {
    title: 'Realtime Error Monitoring',
    body: 'Every fault the site throws in a visitor’s browser reaches me as it happens.',
  },
  {
    title: 'Found on Google',
    body: 'Organic search work every month, aimed at what people near you actually type.',
  },
]

export const QUOTED_SEPARATELY =
  'Anything past that is quoted on its own, and you agree to the number before the work starts.'

/**
 * Schema.org wants the figure as a bare decimal, which is neither of the two
 * shapes above. It is divided out of the cents rather than typed a third time,
 * so a price change moves one pair of numbers and the markup follows.
 */
const asDecimal = cents => String(cents / 100)

export const PRICE_OFFERS = [
  {
    '@type': 'Offer',
    name: 'Website build',
    priceCurrency: 'USD',
    availability: 'https://schema.org/InStock',
    priceSpecification: {
      '@type': 'PriceSpecification',
      minPrice: asDecimal(BUILD_PRICE_CENTS),
      priceCurrency: 'USD',
    },
  },
  {
    '@type': 'Offer',
    name: 'Hosting, changes, monitoring, and SEO',
    priceCurrency: 'USD',
    availability: 'https://schema.org/InStock',
    priceSpecification: {
      '@type': 'UnitPriceSpecification',
      minPrice: asDecimal(MONTHLY_PRICE_CENTS),
      priceCurrency: 'USD',
      unitCode: 'MON',
    },
  },
]
