import { Link } from 'react-router-dom'
import { ArrowUpRight, Clock, Mail, MessageSquareOff, Phone, ReceiptText } from 'lucide-react'
import {
  COMPANY_PHONE,
  COMPANY_PHONE_HREF,
  START_LINK,
  SUPPORT_EMAIL,
} from '@constants/navigation/NavigationConstants'
import Magnet from '@components/reactbits/Magnet'
import { AccentGradient } from '@components/reactbits/AccentGradient'
import Reveal from '@components/page-bands/Reveal'
import { HOME } from '@constants/taylorwebsite/TaylorwebsiteHomeConstants'
import { IS_SECOND_SITE } from '../../../../lib/constants/site/CurrentSiteConstants.js'

// Sits on the page's own ground, not a dark slab, so it follows the light or dark setting.

const STUDIO_REPLIES = [
  { Icon: Clock, label: 'Usually a reply within the hour' },
  { Icon: ReceiptText, label: 'A plan and a price before any work starts' },
  { Icon: MessageSquareOff, label: 'No sales pitch' },
]

const REPLIES = IS_SECOND_SITE ? HOME.cta.replies : STUDIO_REPLIES

export default function FinalCTASection() {
  return (
    <section className="section-y-lg border-hair-paper relative overflow-hidden border-t bg-paper">
      <div className="container-rail relative">
        <Reveal className="panel-plane card-lift relative overflow-hidden rounded-[var(--r-feature)]">
          <div
            className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent/45 to-transparent"
            aria-hidden="true"
          />
          <div className="grid gap-10 p-8 sm:p-12 lg:grid-cols-[1.15fr_1fr] lg:items-stretch lg:gap-14 lg:p-14">
            <div className="flex flex-col gap-6 lg:py-2">
              {IS_SECOND_SITE ? (
                <>
                  <p className="section-label flex items-center gap-3 text-accent">
                    <span className="h-1.5 w-1.5 flex-shrink-0 bg-accent" aria-hidden="true" />
                    {HOME.cta.eyebrow}
                  </p>
                  <h2 className="display-3 font-semibold leading-[1.04] tracking-tightest text-[color:var(--plane-ink)] [text-wrap:balance]">
                    {HOME.cta.heading} <AccentGradient>{HOME.cta.accentText}</AccentGradient>.
                  </h2>
                  <p className="max-w-[44ch] text-[16px] leading-relaxed text-[color:var(--plane-ink-soft)] sm:text-[17px]">
                    {HOME.cta.description}
                  </p>
                </>
              ) : (
                <>
                  <p className="section-label flex items-center gap-3 text-accent">
                    <span className="h-1.5 w-1.5 flex-shrink-0 bg-accent" aria-hidden="true" />
                    Let’s Talk
                  </p>
                  <h2 className="display-3 font-semibold leading-[1.04] tracking-tightest text-[color:var(--plane-ink)] [text-wrap:balance]">
                    Ready to <AccentGradient>be the one they call</AccentGradient>?
                  </h2>
                  <p className="max-w-[44ch] text-[16px] leading-relaxed text-[color:var(--plane-ink-soft)] sm:text-[17px]">
                    You tell me what the business does and which customers you want. Hosting,
                    backups, monitoring, and changes whenever you need them stay with me.
                  </p>
                </>
              )}
              <div className="mt-auto flex flex-col gap-5 pt-4">
                <Magnet padding={70} magnetStrength={3.5} wrapperClassName="self-start">
                  {/* Both sites go to the same form; only the label differs. */}
                  <Link to="/contact" className="btn btn-primary group">
                    {IS_SECOND_SITE ? START_LINK.label : 'Get a Plan and a Price'}
                    <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                  </Link>
                </Magnet>
                {/* Phone and email too, for visitors who would rather call than type. */}
                <div className="flex flex-wrap items-center gap-x-6">
                  <DirectLine icon={Phone} href={COMPANY_PHONE_HREF} label={COMPANY_PHONE} />
                  <DirectLine icon={Mail} href={`mailto:${SUPPORT_EMAIL}`} label={SUPPORT_EMAIL} />
                </div>
              </div>
            </div>

            <div className="plane-inset flex flex-col p-6 sm:p-8">
              <p className="section-label-sm text-paper-faint">What Happens Next</p>
              <ul className="flex flex-1 flex-col">
                {REPLIES.map((reply, index) => (
                  <li
                    key={reply.label}
                    className={`border-hair-paper flex flex-1 items-center gap-4 py-5 ${
                      index ? 'border-t' : ''
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="border-hair-paper flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--r-control)] border bg-[color:var(--wash-accent)] text-accent"
                    >
                      <reply.Icon className="h-[18px] w-[18px]" />
                    </span>
                    <span className="text-[15px] font-medium leading-snug text-ink-paper">
                      {reply.label}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  )
}

function DirectLine(props) {
  const { icon: Icon, href, label } = props
  return (
    <a
      href={href}
      className="inline-flex min-h-[44px] touch-manipulation items-center gap-2 text-[15px] font-medium text-[color:var(--plane-ink-soft)] transition-colors duration-200 hover:text-[color:var(--accent-loud)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--accent)]"
    >
      <Icon aria-hidden="true" className="h-4 w-4" />
      {label}
    </a>
  )
}
