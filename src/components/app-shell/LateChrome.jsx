import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import QuietBoundary from './QuietBoundary'
import { claimCaught } from '@utils/errors/CaughtErrorUtility'
import { lazyWithRetry } from '@utils/loading/LazyWithRetryUtility'

// Rebuilds of a failed piece after the reader changes page. One: a third try fails like the second.
const DEFAULT_RENEWALS = 1

// Rebuilds on a timer for a reader who stays put, counted apart from page changes so the timer
// cannot use up the page-change try.
const DEFAULT_WAITS = 1

// Milliseconds after giving up: past a typical short outage, while the reader is still on the page.
const WAIT_MS = 5000

/**
 * A late-loading piece of chrome that is offered again after it fails: once when the reader changes
 * page, and once after a wait. Each retry builds a new lazy component, because `React.lazy` caches
 * its rejection, and passes the error to `lazyWithRetry` so it skips addresses already refused.
 * A piece that loaded fine never retries.
 *
 * @param {{ load: () => Promise<{ default: React.ComponentType }>, renewals?: number, waits?: number, waitMs?: number }} props -
 *   `load` must stay the same function for the life of the page, or the piece is rebuilt on every
 *   navigation. Everything else is passed to the piece itself.
 */
export default function LateChrome({
  load,
  renewals = DEFAULT_RENEWALS,
  waits = DEFAULT_WAITS,
  waitMs = WAIT_MS,
  ...forwarded
}) {
  const { pathname } = useLocation()
  const [attempt, setAttempt] = useState(0)
  // The page it failed on, not a flag, so a later page change can be told apart from the failure.
  // The error is kept because the next try starts from the address it names.
  const [gave, setGave] = useState(null)
  // A ref, so a page change does not re-render the decorated content.
  const cause = useRef(null)

  // Not `useMemo`: React may recompute it, which would make a new component and refetch the chunk.
  const built = useRef({ attempt: -1, Component: null })
  if (built.current.attempt !== attempt) {
    built.current = { attempt, Component: lazyWithRetry(load, { after: cause.current }) }
  }
  const Component = built.current.Component

  const failed = useCallback(
    error => {
      // Claimed first: the reporter hears the caught error at once and would file a fault that a retry may fix.
      claimCaught(error)
      cause.current = error
      setGave(pathname)
    },
    [pathname]
  )

  // Page-change and timer tries are counted apart so the timer cannot use up both. A ref, because
  // it must update the moment a try starts, or a second timer could start behind the first.
  const spent = useRef({ moved: 0, waited: 0 })

  // Reported once, only after every retry fails; a piece that recovers is not a fault.
  const told = useRef(false)
  const tell = useCallback(() => {
    if (told.current) return
    told.current = true
    // The reporter channel for maintainers, also used by `services/live-chat/LiveChatService.js`; nothing reaches the reader's console.
    console.error(cause.current)
  }, [])

  useEffect(() => {
    if (gave === null) return

    const renew = () => {
      setGave(null)
      setAttempt(used => used + 1)
    }

    // The reader has gone somewhere since the piece gave up.
    if (gave !== pathname) {
      if (spent.current.moved >= renewals) {
        tell()
        return
      }
      spent.current.moved += 1
      renew()
      return
    }

    // No page change, so wait instead. The effect cleanup clears the timer, so a piece that came back is not fetched again.
    if (spent.current.waited >= waits) {
      tell()
      return
    }
    const timer = setTimeout(() => {
      spent.current.waited += 1
      renew()
    }, waitMs)
    return () => clearTimeout(timer)
  }, [pathname, gave, renewals, waits, waitMs, tell])

  return (
    <QuietBoundary key={attempt} onFail={failed}>
      <Suspense fallback={null}>
        <Component {...forwarded} />
      </Suspense>
    </QuietBoundary>
  )
}
