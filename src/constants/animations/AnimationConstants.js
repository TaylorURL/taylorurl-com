// Framer Motion variants. MotionConfig in Providers.jsx handles reduced motion for these only;
// frame loops, canvas, CSS animations and filters must check it themselves.

export const EASE = [0.22, 1, 0.36, 1]

export const fadeInUp = {
  initial: { opacity: 0, y: 16 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '0px 0px 15% 0px' },
  transition: { duration: 0.4, ease: EASE },
}

export const fadeInUpMount = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.42, ease: EASE },
}

export const rise = delay => ({
  ...fadeInUpMount,
  transition: { ...fadeInUpMount.transition, delay },
})

// Done within a page change, since chrome reacting to scroll is the smaller event.
const CHROME_MS = 0.25

const chromeTransition = { duration: CHROME_MS, ease: EASE }

export const chromeSlideIn = {
  initial: { opacity: 0, transform: 'translateX(12px)' },
  animate: { opacity: 1, transform: 'translateX(0px)' },
  exit: { opacity: 0, transform: 'translateX(12px)' },
  transition: chromeTransition,
}

export const waitFade = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0 },
  transition: { duration: 0.2, ease: EASE },
}
