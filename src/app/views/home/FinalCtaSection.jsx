import { Link } from 'react-router-dom'
import { m } from 'framer-motion'
import { ArrowUpRight } from 'lucide-react'
import { fadeInUp } from '@constants/animations'
import Magnet from '@reactbits/Magnet/Magnet'
import { LazyAurora } from '@reactbits/LazyBg'
import { AccentGradient } from '@reactbits/kit'

export default function FinalCtaSection() {
  return (
    <section
      data-ground="dark"
      className="border-hair relative overflow-hidden border-t bg-bg py-28 text-ink sm:py-36"
    >
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] opacity-50 [mask-image:linear-gradient(to_bottom,black,transparent)]"
        aria-hidden="true"
      >
        <LazyAurora amplitude={1.1} blend={0.6} speed={0.7} />
      </div>
      <div className="grid-blueprint absolute inset-0 opacity-60" aria-hidden="true" />
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 h-[700px] w-[1100px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-[0.15]"
        style={{ background: 'radial-gradient(ellipse at center, var(--accent), transparent 70%)' }}
        aria-hidden="true"
      />
      <div
        className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent/40 to-transparent"
        aria-hidden="true"
      />

      <m.div {...fadeInUp} className="container-rail relative flex flex-col gap-12 text-center">
        <div className="flex flex-col gap-8">
          <div className="flex flex-col gap-6">
            <p className="section-label text-accent">Let’s Talk</p>
            <h2 className="display-2 mx-auto max-w-4xl font-semibold leading-[0.98] tracking-tightest text-ink [text-wrap:balance]">
              Ready to <AccentGradient>be the one they call</AccentGradient>?
            </h2>
          </div>
          <p className="mx-auto max-w-xl text-[17px] leading-relaxed text-ink-soft sm:text-[19px]">
            You tell me what the business does and what you need. Hosting, backups, monitoring, and
            the small changes after launch stay with me.
          </p>
        </div>
        <div className="flex flex-col gap-8">
          <div className="flex justify-center">
            <Magnet padding={90} magnetStrength={3.5}>
              <Link to="/contact" className="btn btn-primary group">
                Tell Me About the Job
                <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </Link>
            </Magnet>
          </div>
          <p className="section-label-sm mx-auto max-w-md text-ink-faint">
            Usually a reply within the hour · A plan and a price before any work starts · No sales
            pitch
          </p>
        </div>
      </m.div>
    </section>
  )
}
