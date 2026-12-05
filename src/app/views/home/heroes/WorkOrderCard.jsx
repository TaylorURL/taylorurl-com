const ORDER_ROWS = [
  { k: 'Scope', v: 'Design, build, hosting, and getting found on Google' },
  { k: 'Service Area', v: 'Baytown and Houston, TX. Remote anywhere.' },
  { k: 'Point of Contact', v: 'Trenton Taylor, the same person who builds it' },
  { k: 'Quote', v: 'A plan and a price before any work starts' },
  { k: 'Turnaround', v: 'Most sites, two to four weeks' },
  {
    k: 'After Launch',
    v: 'Hosting, backups, monitoring, and small changes. $99 a month, ongoing.',
  },
]

/**
 * The hero's figure: the terms of a job, set as the order form they would be
 * written on. It states what the arrangement is rather than describing it, so
 * the reader can read the deal off the page instead of taking it on trust.
 */
export default function WorkOrderCard() {
  return (
    <div className="panel-static relative bg-[color:var(--paper-field)]">
      <p className="border-hair-paper section-label-sm border-b px-6 py-4 text-accent sm:px-8">
        Work Order
      </p>

      <dl className="divide-y divide-[color:var(--paper-hairline)]">
        {ORDER_ROWS.map(row => (
          <div
            key={row.k}
            className="grid grid-cols-1 gap-1 px-6 py-5 sm:grid-cols-[10rem_1fr] sm:gap-6 sm:px-8"
          >
            <dt className="section-label-sm text-paper-faint sm:pt-1">{row.k}</dt>
            <dd className="text-[15px] leading-relaxed text-ink-paper">{row.v}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
