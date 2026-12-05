import { Link } from 'react-router-dom'
import { m } from 'framer-motion'
import { ArrowUpRight, Mail, MapPin, Phone } from 'lucide-react'
import { MarkFacebook, MarkTrustpilot } from '@components/brandMarks'
import { TRUSTPILOT_PROFILE_URL } from '@data/trustpilot'
import {
  COMPANY_LOCATION,
  COMPANY_PHONE,
  COMPANY_PHONE_HREF,
  FACEBOOK_URL,
  LEGAL_LINKS,
  PRIMARY_LINKS,
  SUPPORT_EMAIL,
} from '@constants/navigation'
import { fadeInUp } from '@constants/animations'
import { GROUNDS } from '@constants/grounds'
import { SERVICE_TOWNS } from '@data/serviceTowns'
import NewsletterSignup from '@components/NewsletterSignup'
import ThemePicker from '@components/ThemePicker'
import Magnet from '@reactbits/Magnet/Magnet'
import ShinyText from '@reactbits/ShinyText/ShinyText'
import { dayIn } from '@lib/time/zone.js'

export default function Footer() {
  // The studio's year rather than the reader's. East of Texas the two differ
  // for the last hours of December, and the line this sits on names a company
  // that is still in the old one.
  const currentYear = Number(dayIn().slice(0, 4))

  return (
    <footer
      {...GROUNDS.dark.attrs}
      className={`relative overflow-hidden border-t ${GROUNDS.dark.section}`}
    >
      <div className={`absolute inset-0 ${GROUNDS.dark.grid}`} aria-hidden="true" />
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent/40 to-transparent" />

      <m.div {...fadeInUp} className="container-rail relative pb-12 pt-24 sm:pt-28">
        <div className="border-hair mb-16 grid gap-10 border-b pb-16 sm:mb-20 sm:pb-20 lg:grid-cols-[1.3fr_1.4fr_0.9fr_0.9fr]">
          <div className="max-w-md">
            <Link
              to="/"
              className="mb-8 block w-fit py-1 opacity-100 transition-opacity duration-200 hover:opacity-80"
            >
              <img
                src="/images/TaylorURL-Logo.webp"
                alt="TaylorURL, custom websites for local businesses in Baytown, TX"
                width="384"
                height="384"
                loading="lazy"
                decoding="async"
                className="block h-32 w-auto sm:h-36"
                style={{ filter: 'brightness(0) invert(var(--mark-invert))' }}
              />
            </Link>
            <p className="mb-8 text-[15px] leading-relaxed text-ink-soft">
              Custom websites for plumbers, barbers, restaurants, and contractors around Baytown,
              Houston, and the rest of Southeast Texas. One person builds your site and keeps it
              running.
            </p>
            <div className="space-y-3">
              <div className="flex items-center gap-3 text-[13px] text-ink-mute">
                <MapPin className="h-4 w-4 text-accent" strokeWidth={1.5} />
                <span>{COMPANY_LOCATION}</span>
              </div>
              <a
                href={COMPANY_PHONE_HREF}
                className="-my-3 flex min-h-[44px] items-center gap-3 py-3 text-[13px] text-ink-mute transition-colors hover:text-accent"
              >
                <Phone className="h-4 w-4 text-accent" strokeWidth={1.5} />
                <span>{COMPANY_PHONE}</span>
              </a>
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="-my-3 flex min-h-[44px] items-center gap-3 py-3 text-[13px] text-ink-mute transition-colors hover:text-accent"
              >
                <Mail className="h-4 w-4 text-accent" strokeWidth={1.5} />
                <span>{SUPPORT_EMAIL}</span>
              </a>
              <a
                href={FACEBOOK_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook"
                className="-my-3 flex min-h-[44px] items-center gap-3 py-3 text-[13px] text-ink-mute transition-colors hover:text-accent"
              >
                <MarkFacebook className="h-4 w-4 text-accent" />
                <span>Facebook</span>
              </a>
              <a
                href={TRUSTPILOT_PROFILE_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Trustpilot"
                className="-my-3 flex min-h-[44px] items-center gap-3 py-3 text-[13px] text-ink-mute transition-colors hover:text-accent"
              >
                <MarkTrustpilot className="h-4 w-4 text-accent" />
                <span>Trustpilot</span>
              </a>
            </div>
          </div>

          <div>
            <p className="section-label-sm mb-5 text-ink-faint">Pages</p>
            {/* Two columns, so the whole map of the site fits beside the block
                to its left rather than running past the bottom of it. */}
            <ul className="grid grid-cols-2 gap-x-6 gap-y-3">
              {PRIMARY_LINKS.map(item => (
                <li key={item.label}>
                  <Link
                    to={item.to}
                    className="group -my-3 inline-flex min-h-[44px] items-center gap-2 py-3 text-[14px] text-ink-soft transition-colors hover:text-ink"
                  >
                    {item.label}
                    <ArrowUpRight className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="section-label-sm mb-5 text-ink-faint">Legal</p>
            <ul className="space-y-3">
              {LEGAL_LINKS.map(item => (
                <li key={item.label}>
                  <Link
                    to={item.to}
                    className="group -my-3 inline-flex min-h-[44px] items-center gap-2 py-3 text-[14px] text-ink-soft transition-colors hover:text-ink"
                  >
                    {item.label}
                    <ArrowUpRight className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" />
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  to="/console/status"
                  className="group -my-3 inline-flex min-h-[44px] items-center gap-2 py-3 text-[14px] text-ink-soft transition-colors hover:text-ink"
                >
                  System Status
                  <ArrowUpRight className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" />
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="section-label-sm mb-5 text-ink-faint">Hire Me</p>
            <Magnet padding={50} magnetStrength={6}>
              <Link to="/start" className="btn btn-secondary group">
                Start a Project
                <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 ease-out-soft group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </Link>
            </Magnet>
            <p className="mt-5 text-[13px] leading-relaxed text-ink-mute">
              Tell me what you need. A plan and a price come back at no charge.
            </p>
          </div>
        </div>

        {/*
          The list, on the bar's own ground rather than a sheet set into it. A
          white card here was the one thing in the footer that did not belong to
          the slab it sat on.
        */}
        <div className="border-hair mb-16 border-b pb-16 sm:mb-20 sm:pb-20">
          <NewsletterSignup source="taylorurl-footer" compact />
        </div>

        {/*
          The service area, rendered twice. Interpuncts and a wrapped run of
          names read as punctuation noise aloud, so the display list is hidden
          from assistive technology and the sr-only sentence carries the same
          cities as one readable line.
        */}
        <div className="mb-16 sm:mb-20">
          <p className="section-label-sm mb-4 text-ink-faint">Working with businesses in</p>
          <div
            aria-hidden="true"
            className="text-ink-ghost watermark-set select-none whitespace-pre-wrap font-semibold leading-[0.92] tracking-tightest"
          >
            {SERVICE_TOWNS.map((c, i) => (
              <span key={c}>
                {c}
                {i < SERVICE_TOWNS.length - 1 && <span className="text-accent"> · </span>}
              </span>
            ))}
          </div>
          <p className="sr-only">Serving {SERVICE_TOWNS.join(', ')}.</p>
        </div>

        <div className="border-hair flex flex-col gap-6 border-t pt-8 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px] text-ink-faint">
            <span>© {currentYear} TaylorURL LLC</span>
            <span className="hidden sm:inline">·</span>
            <span>Baytown, TX</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
            <ThemePicker />
            <Link
              to="/console/status"
              className="group -my-4 inline-flex min-h-[44px] items-center gap-2.5 py-4 text-[13px] font-medium text-ink-mute transition-colors hover:text-ink"
            >
              <span className="h-2 w-2 flex-shrink-0 rounded bg-accent" />
              <ShinyText
                text="Check Site Status"
                color="var(--ink-mute)"
                shineColor="var(--shine-sweep)"
                speed={4}
              />
            </Link>
          </div>
        </div>
      </m.div>
    </footer>
  )
}
