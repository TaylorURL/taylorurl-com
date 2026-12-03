import { useEffect, useRef, useState } from 'react'
import { m, AnimatePresence } from 'framer-motion'
import { useOnDarkBackground } from '@hooks/themes/useOnDarkBackground'
import { useScrolledPast } from '@hooks/scroll/useScrolledPast'
import { chromeSlideIn } from '@constants/animations/AnimationConstants'

const SHOW_THRESHOLD = 320

const SECTIONS = [
  { id: 'hero', label: 'Index', num: '00' },
  { id: 'who', label: 'Built', num: '01' },
  { id: 'capabilities', label: 'Work', num: '02' },
  { id: 'testimonials', label: 'Voices', num: '03' },
  { id: 'how', label: 'Process', num: '04' },
  { id: 'cta', label: 'Contact', num: '05' },
]

// Fraction of the window height where the page is read; matches the band below.
const READ_LINE = 0.35

// A 5% strip on the read line: a section enters or leaves it only when its edge crosses the line.
const BAND = '-30% 0px -65% 0px'

// Read from positions, not the last crossing: below the last section (the footer) nothing is in
// the band, so a page loaded there would otherwise show the first section.
function sectionAtReadLine() {
  const line = window.innerHeight * READ_LINE
  let current = SECTIONS[0].id
  for (const section of SECTIONS) {
    const el = document.getElementById(section.id)
    if (el && el.getBoundingClientRect().top <= line) current = section.id
  }
  return current
}

export default function SectionIndicator() {
  const [active, setActive] = useState(SECTIONS[0].id)
  const visible = useScrolledPast(SHOW_THRESHOLD)
  const wrapperRef = useRef(null)
  const probeRef = useRef(null)
  const onDark = useOnDarkBackground(probeRef, [wrapperRef])

  useEffect(() => {
    const read = () => setActive(sectionAtReadLine())

    // An observer, not a scroll handler, so frames with no crossing cost nothing.
    const observer = new IntersectionObserver(read, { rootMargin: BAND })
    SECTIONS.forEach(section => {
      const el = document.getElementById(section.id)
      if (el) observer.observe(el)
    })

    // A resize moves the read line without any crossing for the observer to report.
    window.addEventListener('resize', read)
    read()

    return () => {
      observer.disconnect()
      window.removeEventListener('resize', read)
    }
  }, [])

  const scrollTo = id => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
  }

  const activeText = onDark ? 'text-ink' : 'text-ink-paper'
  const inactiveText = onDark ? 'text-ink-faint' : 'text-[color:var(--paper-ink-faint)]'
  const inactiveLine = onDark ? 'bg-ink-faint' : 'bg-[color:var(--paper-ink-faint)]'
  const hoverLine = onDark ? 'group-hover:bg-ink' : 'group-hover:bg-ink-paper'

  return (
    <>
      <span
        ref={probeRef}
        aria-hidden
        className="pointer-events-none fixed right-10 top-1/2 h-1 w-1 -translate-y-1/2"
      />
      <AnimatePresence>
        {visible && (
          <m.div
            ref={wrapperRef}
            initial={chromeSlideIn.initial}
            animate={chromeSlideIn.animate}
            exit={chromeSlideIn.exit}
            transition={chromeSlideIn.transition}
            className="fixed right-6 top-1/2 z-[var(--z-float)] hidden -translate-y-1/2 flex-col items-end gap-3 lg:flex"
          >
            {SECTIONS.map(section => {
              const isActive = active === section.id
              return (
                <button
                  className="group flex items-center gap-3 transition-transform duration-300 ease-out-soft hover:-translate-x-0.5"
                  key={section.id}
                  type="button"
                  onClick={() => scrollTo(section.id)}
                  aria-label={`Go to ${section.label} section`}
                  aria-current={isActive ? 'true' : undefined}
                >
                  <span
                    className={`section-label-sm transition-colors duration-300 ease-out-soft ${
                      isActive
                        ? `${activeText} opacity-100`
                        : `${inactiveText} opacity-0 group-hover:opacity-100`
                    }`}
                  >
                    {section.num} {section.label}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`block h-px transition-[width,background-color] duration-300 ease-out-soft ${
                      isActive
                        ? 'w-7 bg-accent'
                        : `w-3 ${inactiveLine} group-hover:w-5 ${hoverLine}`
                    }`}
                  />
                </button>
              )
            })}
          </m.div>
        )}
      </AnimatePresence>
    </>
  )
}
