/**
 * Imports nothing, and must not: the route table reads this under plain node in Vite's config load,
 * where no alias resolves and no JSX compiles.
 */
const LINES = [
  {
    slug: 'software-engineering',
    name: 'Software Engineering',
    summary: 'Applications, integrations and internal tools, built to order.',
  },
  {
    slug: 'tracking-repair',
    name: 'Tracking Repair',
    summary: 'Ad tracking that reports the leads that actually came in.',
  },
  {
    slug: 'outbound',
    name: 'Outbound Email',
    summary: 'Cold email run from a sending domain of your own.',
  },
]

export const SERVICE_LINES = LINES.map(line => ({ ...line, path: `/services/${line.slug}` }))
