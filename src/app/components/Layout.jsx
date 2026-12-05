import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Navigation from './Navigation'
import PageTransition from './PageTransition'
import { DeferredWaiting } from './Waiting'
import Footer from './Footer'
import ScrollProgress from './ScrollProgress'
import BackToTop from './BackToTop'
import { announceGroundChange } from '@hooks/useOnDarkBackground'

const SectionIndicator = lazy(() => import('./SectionIndicator'))

// The assistant reaches every marketing page, so it is the one piece of chrome
// that would otherwise sit in the first bundle for the sake of a corner nobody
// has pressed yet. It arrives on its own.
const LiveChat = lazy(() => import('./LiveChat'))

/**
 * Tells the fixed chrome that the ground under it has been replaced.
 *
 * The bar picks its ink by sampling whatever sits behind it, and a page change
 * swaps that out from under it. It sits inside the page's own transition and
 * inside its suspense boundary, so it mounts at the one moment the answer has
 * actually changed: when a route's content is on the page. A timer set from the
 * URL change instead reads whichever page is still on screen, which is the
 * outgoing one for as long as the outgoing one takes to leave.
 *
 * The second reading is a frame later, for a section whose ground is settled by
 * a webfont or an image rather than by the markup that just landed.
 */
function GroundSignal() {
  useEffect(() => {
    announceGroundChange()
    const frame = requestAnimationFrame(announceGroundChange)
    return () => cancelAnimationFrame(frame)
  }, [])
  return null
}

export default function Layout() {
  const location = useLocation()
  const isHome = location.pathname === '/'
  // The console carries its own chrome: a column of sections, a bar holding the
  // site and window pickers, and one region that scrolls. Putting the marketing
  // bar above it and the marketing footer below it would give a dashboard two
  // navigations and a page that scrolls in two places, which is what made it
  // read as a page with tables on it rather than as a dashboard.
  const isConsole = location.pathname.startsWith('/console')
  // The sign-in screens carry their own: a wordmark that goes home and a panel
  // saying what the account opens. The marketing bar over them puts a second
  // wordmark beside that one and offers a reader on the log-in page a link to
  // the log-in page.
  const isAuth = /^\/(login|signup)\/?$/.test(location.pathname)
  const bare = isConsole || isAuth
  const mainRef = useRef(null)

  // Whether the served page has been adopted. The two deferred pieces at the
  // foot of this file wait on it.
  //
  // Both show nothing while their chunk is on its way, so neither has anything
  // to contribute to the page a visitor is handed. Left ungated they contribute
  // something worse: an import held by name is resolved once per process, and
  // the prerender walks every route in one, so the first page built writes
  // nothing for them and every page built after it writes the whole thing. The
  // browser, opening any one page on its own, has resolved neither and shows
  // nothing - and markup the browser will not claim is markup the page it was
  // handed gets thrown out over.
  const [adopted, setAdopted] = useState(false)
  useEffect(() => setAdopted(true), [])

  // The console keeps its own chrome across every section under it, so all of
  // them are one page as far as this transition is concerned; the column and the
  // bar stay where they are and the work region does its own crossfade. Every
  // other URL is a page of its own.
  const routeKey = isConsole ? '/console' : location.pathname

  // Both of these move the page under whoever is reading it, so they wait until
  // the outgoing page has gone rather than firing the moment the URL changes.
  // Scrolling a page a reader is still looking at back to the top is the jump
  // the transition exists to remove, and moving focus before the new content is
  // there announces the page a reader has just left.
  const arrive = useCallback(() => {
    window.scrollTo(0, 0)
    // Without this a reader on the keyboard or a screen reader is left wherever
    // the last page's focus was, usually a link in the navigation, and has to
    // tab back down through the chrome to reach what they navigated to.
    mainRef.current?.focus({ preventScroll: true })
  }, [])

  return (
    <div className="min-h-dvh text-ink-paper">
      <a
        href="#main-content"
        className="sr-only transition-colors duration-200 ease-out-soft hover:bg-[color:var(--accent-fill-hi)] focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[var(--z-skip)] focus:rounded-[var(--r-control)] focus:bg-[color:var(--accent-fill)] focus:px-4 focus:py-2.5 focus:text-[15px] focus:font-semibold focus:text-[color:var(--on-accent)] focus:shadow-[var(--raise)]"
      >
        Skip to Main Content
      </a>
      {!bare && <ScrollProgress />}
      {!bare && <Navigation />}
      <main id="main-content" ref={mainRef} tabIndex={-1}>
        <PageTransition routeKey={routeKey} onArrive={arrive} className="page-arrive">
          {/* Each page waits inside its own transition rather than under one
              boundary above the chrome. A page whose code is still coming down
              then costs the page, not the bar and the footer with it, and the
              outgoing page still gets to leave first. */}
          <Suspense fallback={<DeferredWaiting />}>
            <GroundSignal />
            <Outlet />
          </Suspense>
        </PageTransition>
      </main>
      {!bare && <Footer />}
      {!bare && <BackToTop />}
      {!bare && adopted && (
        <Suspense fallback={null}>
          <LiveChat startOpen={location.pathname === '/live'} />
        </Suspense>
      )}
      {isHome && adopted && (
        <Suspense fallback={null}>
          <SectionIndicator />
        </Suspense>
      )}
    </div>
  )
}
