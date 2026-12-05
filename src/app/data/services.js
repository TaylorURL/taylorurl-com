// The four things TaylorURL sells, in the order the services page presents
// them. The index renders its rows from this list, each line has a page of its
// own at `path`, and the navigation's Services panel renders its entries from
// the same list, so a service cannot exist in one of the three and not the
// others.
//
// `slug` does two jobs. It is the id the index puts on the row, so
// `/services#<slug>` still lands on the service it names, and it is the last
// segment of that service's own page.
// `summary` is the one line a menu row or a card shows; the pages themselves
// run longer than either can hold.
const LINES = [
  {
    slug: 'new-website',
    name: 'A Brand-New Website',
    summary: 'Designed around your business, not a template.',
  },
  {
    slug: 'redesign',
    name: 'Rebuilding Your Current Site',
    summary: 'Rebuilt from the ground up when the old one stopped earning.',
  },
  {
    slug: 'online-tools',
    name: 'Booking, Ordering, and Tools',
    summary: 'Booking, ordering, and quote forms wired into what you already run.',
  },
  {
    slug: 'care',
    name: 'Keeping It Running',
    summary: 'Hosting, security, backups, and a direct line to me.',
  },
]

export const SERVICE_LINES = LINES.map(line => ({ ...line, path: `/services/${line.slug}` }))
