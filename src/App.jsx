import { Suspense } from 'react'
import { DeferredWaiting } from '@components/app-shell/Waiting'
import ErrorBoundary from '@components/app-shell/ErrorBoundary'
import { useClickEffect } from '@hooks/chrome/useClickEffect'
import { useEarlyPress } from '@hooks/chrome/useEarlyPress'
import AppRoutes from './components/app-shell/AppRoutes'

/**
 * The routed page. Both entries render it at the same depth, because React numbers its generated
 * ids by tree position and they must match between the markup and the browser.
 */
export default function App({ views }) {
  useClickEffect()
  useEarlyPress()

  return (
    <ErrorBoundary>
      <Suspense fallback={<DeferredWaiting />}>
        <AppRoutes views={views} />
      </Suspense>
    </ErrorBoundary>
  )
}
