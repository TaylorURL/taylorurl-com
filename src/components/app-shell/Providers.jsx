import { StrictMode } from 'react'
import { HelmetProvider } from 'react-helmet-async'
import { domAnimation, LazyMotion, MotionConfig } from 'framer-motion'
import { ToastProvider } from '@context/toasts/ToastContext'

/**
 * Everything wrapped around the router. Both entries use this one stack because React numbers
 * `useId` ids by tree position, and a provider on only one side would break them.
 */
export default function Providers({ children }) {
  return (
    <StrictMode>
      <HelmetProvider>
        {/* `m` plus `domAnimation` keeps the full animation library out of the first bundle; `strict` blocks the full component. */}
        <LazyMotion features={domAnimation} strict>
          <MotionConfig reducedMotion="user">
            <ToastProvider>{children}</ToastProvider>
          </MotionConfig>
        </LazyMotion>
      </HelmetProvider>
    </StrictMode>
  )
}
