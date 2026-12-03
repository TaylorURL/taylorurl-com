// Framer Motion variants. MotionConfig in Providers.jsx handles reduced motion for these only;
// frame loops, canvas, CSS animations and filters must check it themselves.

export const EASE = [0.22, 1, 0.36, 1]

// Seconds. The longest any motion on the site may run.
export const MAX_MS = 0.45

export const fadeInUp = {
  initial: { opacity: 0, y: 16 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '0px 0px 15% 0px' },
  transition: { duration: 0.4, ease: EASE },
}

export const staggerChild = (index, delay = 0.06) => ({
  initial: { opacity: 0, y: 18 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '0px 0px 15% 0px' },
  transition: { delay: index * delay, duration: 0.42, ease: EASE },
})

export const fadeInUpMount = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.42, ease: EASE },
}

export const rise = delay => ({
  ...fadeInUpMount,
  transition: { ...fadeInUpMount.transition, delay },
})

export const slideInLeftMount = {
  initial: { opacity: 0, x: -24 },
  animate: { opacity: 1, x: 0 },
  transition: { duration: 0.45, ease: EASE },
}

export const slideInRightMount = {
  initial: { opacity: 0, x: 24 },
  animate: { opacity: 1, x: 0 },
  transition: { duration: 0.45, ease: EASE },
}

// The page-to-page contract. Leaving is quicker than arriving: an exit a reader
// waits through is dead time, while an entrance that lands too fast is a cut.
const PAGE_EXIT_MS = 0.16
const PAGE_ENTER_MS = 0.24

// Read by fixed chrome, which stands on its own surface while a page is being replaced.
export const PAGE_CHANGE_MS = Math.round((PAGE_EXIT_MS + PAGE_ENTER_MS) * 1000)

export const pageEnter = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0, transition: { duration: PAGE_EXIT_MS, ease: EASE } },
  transition: { duration: PAGE_ENTER_MS, ease: EASE },
}

// Opacity only: the wait already reserved the layout.
export const settleIn = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  transition: { duration: PAGE_ENTER_MS, ease: EASE },
}

// Done within a page change, since chrome reacting to scroll is the smaller event.
const CHROME_MS = 0.25

const chromeTransition = { duration: CHROME_MS, ease: EASE }

export const chromeRise = {
  initial: { opacity: 0, transform: 'translateY(12px)' },
  animate: { opacity: 1, transform: 'translateY(0px)' },
  exit: { opacity: 0, transform: 'translateY(12px)' },
  transition: chromeTransition,
}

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
