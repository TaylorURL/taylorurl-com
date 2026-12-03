import { HOME } from '@constants/taylorwebsite/TaylorwebsiteHomeConstants'
import Reveal from '@components/page-bands/Reveal'
import { CapabilityCard } from './CapabilityCard'
import { CapabilityPlane } from './CapabilityPlane'

// Each row is read from the service line's record, so prices match the service page.

function Terms({ line }) {
  return (
    <CapabilityPlane className="p-8 sm:p-10">
      <dl className="plane-inset divide-y divide-[color:var(--plane-hairline)]">
        {HOME.lines.rows.map(row => (
          <div key={row.label} className="flex flex-col gap-1.5 p-5 sm:p-6">
            <dt className="section-label-sm text-paper-faint">{row.label}</dt>
            <dd className="text-[14px] leading-relaxed text-[color:var(--plane-ink)]">
              {line[row.key]}
            </dd>
          </div>
        ))}
      </dl>
    </CapabilityPlane>
  )
}

export default function ServiceLinesSection() {
  return (
    <section className="section-y-lg border-hair-paper relative overflow-hidden border-t bg-paper">
      <div className="container-rail relative">
        <Reveal
          as="h2"
          className="display-3 max-w-[24ch] font-semibold leading-[1.06] tracking-tightest text-ink-paper [text-wrap:balance]"
        >
          {HOME.lines.heading} <span className="text-paper-soft">{HOME.lines.tail}</span>
        </Reveal>

        <div className="mt-14 grid gap-5 lg:grid-cols-3">
          {HOME.lines.cards.map(line => (
            <CapabilityCard
              key={line.slug}
              to={line.path}
              cta={HOME.lines.cta}
              title={line.name}
              blurb={line.blurb}
            >
              <Terms line={line} />
            </CapabilityCard>
          ))}
        </div>
      </div>
    </section>
  )
}
