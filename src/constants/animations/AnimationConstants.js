// Framer Motion variants. MotionConfig in Providers.jsx handles reduced motion for these only;
// frame loops, canvas, CSS animations and filters must check it themselves.

export const EASE = [0.22, 1, 0.36, 1]

export const fadeInUp = {
  initial: { opacity: 0, y: 16 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '0px 0px 15% 0px' },
  transition: { duration: 0.4, ease: EASE },
}

export const waitFade = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0 },
  transition: { duration: 0.2, ease: EASE },
}
