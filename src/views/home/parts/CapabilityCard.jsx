import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import Reveal from '@components/page-bands/Reveal'

// Shared by both sites' bands so a restyle lands once and the two cannot drift apart.

// The corner arrow is part of the same link as the label, so the card has one tab stop.
// Reveal wraps the article itself; a wrapper would become a grid cell and need the wide card's span.
export function Card({ title, blurb, to, cta, children, wide }) {
  return (
    <Reveal
      as="article"
      className={`card-lift group/card relative flex flex-col overflow-hidden bg-paper ${
        wide ? 'md:col-span-2' : ''
      }`}
    >
      <div className="flex flex-col gap-3 p-8 pr-16 sm:p-10 sm:pr-20">
        <h3 className="display-6 font-semibold leading-[1.15] tracking-tight text-ink-paper [text-wrap:balance]">
          {title}
        </h3>
        <p className="max-w-[48ch] text-[15px] leading-relaxed text-paper-soft">{blurb}</p>
        <Link
          to={to}
          className="inline-flex min-h-[44px] touch-manipulation items-center gap-2 self-start text-[14px] font-semibold text-accent transition-colors duration-200 hover:text-[color:var(--accent-hi)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--accent)] active:scale-[0.97]"
        >
          {cta}
          <span
            aria-hidden="true"
            className="border-hair-paper-strong text-paper-faint absolute right-8 top-8 flex h-8 w-8 items-center justify-center rounded-[var(--r-control)] border bg-[color:var(--paper-field)] transition-colors duration-200 before:absolute before:-inset-1.5 before:content-[''] group-hover/card:border-[color:var(--accent)] group-hover/card:bg-accent group-hover/card:text-[color:var(--on-accent)] sm:right-10 sm:top-10"
          >
            <ArrowUpRight className="h-4 w-4" />
          </span>
        </Link>
      </div>
      {children}
    </Reveal>
  )
}

export function Foot({ children, className = '' }) {
  return <div className={`card-foot mt-auto ${className}`}>{children}</div>
}

export function Plane({ children, className = '' }) {
  return <div className={`card-plane mt-auto ${className}`}>{children}</div>
}
