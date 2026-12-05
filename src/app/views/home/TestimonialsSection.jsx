import { m } from 'framer-motion'
import { ArrowUpRight, PencilLine } from 'lucide-react'
import ClientTestimonialCard from '@components/ClientTestimonialCard'
import TrustpilotBadge from '@components/TrustpilotBadge'
import { fadeInUp } from '@constants/animations'
import { BIO_TEXT, BIO_TITLE } from '@lib/mail/bio.js'
import {
  TRUSTPILOT_EVALUATE_URL,
  TRUSTPILOT_PROFILE_URL,
  TRUSTPILOT_REVIEW_LIST,
} from '@data/reviews'
import { AccentGradient } from '@reactbits/kit'

export default function TestimonialsSection() {
  return (
    <section className="section-y-lg border-hair-paper relative overflow-hidden border-t bg-paper">
      <div className="grid-blueprint-paper-fine absolute inset-0 opacity-40" aria-hidden="true" />
      <div className="container-rail relative flex flex-col gap-12 md:gap-16">
        <m.div
          {...fadeInUp}
          className="border-hair-paper grid items-end gap-10 border-b pb-16 lg:grid-cols-[1.4fr_1fr]"
        >
          <div>
            <p className="section-label mb-5 text-[color:var(--tp-ink)]">Reviews</p>
            <h2 className="display-2 font-semibold leading-[1.02] tracking-tightest text-ink-paper [text-wrap:balance]">
              Owners who
              <br />
              <AccentGradient>hired me.</AccentGradient>
            </h2>
          </div>
          <div className="flex flex-col items-start gap-7 lg:items-end">
            <div className="flex items-start gap-4 lg:flex-row-reverse">
              <img
                src="/images/trenton-taylor.webp"
                srcSet="/images/trenton-taylor.webp 1x, /images/trenton-taylor@2x.webp 2x"
                alt=""
                width="72"
                height="72"
                loading="lazy"
                decoding="async"
                className="border-hair-paper-strong h-[72px] w-[72px] shrink-0 rounded-md border object-cover"
              />
              <div className="max-w-[46ch] lg:text-right">
                <p className="text-[14px] font-semibold text-ink-paper">
                  Trenton Taylor <span className="text-paper-faint font-normal">· {BIO_TITLE}</span>
                </p>
                <p className="mt-2 text-[14px] leading-relaxed text-paper-soft">{BIO_TEXT}</p>
              </div>
            </div>
            <TrustpilotBadge profileUrl={TRUSTPILOT_PROFILE_URL} variant="paper" />
          </div>
        </m.div>

        <div className="border-hair-paper-strong grid gap-5 border-t pt-8 md:grid-cols-3">
          {TRUSTPILOT_REVIEW_LIST.map((review, index) => (
            <ClientTestimonialCard key={review.displayUrl} review={review} index={index} />
          ))}
        </div>

        <div className="flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4">
          <a
            href={TRUSTPILOT_EVALUATE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="btn group bg-[color:var(--tp-fill)] text-[color:var(--on-accent)] hover:bg-[color:color-mix(in_srgb,var(--tp-fill)_84%,var(--scrim-ink))]"
          >
            <PencilLine aria-hidden="true" className="h-3.5 w-3.5" />
            Leave a Review
            <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </a>
          <a
            href={TRUSTPILOT_PROFILE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-secondary group"
          >
            See All Reviews
            <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </a>
        </div>
      </div>
    </section>
  )
}
