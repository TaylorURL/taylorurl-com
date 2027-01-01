const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

/**
 * An article's date as midnight UTC, so builds in different time zones agree. Throws on a date it cannot read.
 *
 * @param {string} date - An article's `date`, e.g. `August 29, 2026`.
 * @returns {Date} Midnight UTC on that day.
 */
export function publishedAt(date) {
  const parts = /^([A-Za-z]+) (\d{1,2}), (\d{4})$/.exec(date)
  const month = parts ? MONTHS.indexOf(parts[1]) : -1
  if (month < 0) throw new Error(`site-routes: "${date}" is not a date an article can carry`)
  return new Date(Date.UTC(Number(parts[3]), month, Number(parts[2])))
}

// Trade names live beside React icons, which plain Node cannot import, so slugs are title-cased here.
// Initialisms are spelled out below; `npm run check:llms` fails if a label no longer matches its slug.
const TRADE_SPELLINGS = { hvac: 'HVAC', seo: 'SEO' }

export function tradeName(slug) {
  return (
    TRADE_SPELLINGS[slug] ||
    slug
      .split('-')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ')
  )
}
