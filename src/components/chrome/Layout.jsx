import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Navigation from '../navigation/Navigation'
import { DeferredWaiting } from '../app-shell/Waiting'
import LateChrome from '../app-shell/LateChrome'
import Footer from './Footer'
import { matchViewKeys } from '@constants/routes/RouteConstants'
import { recordCall, recordPageView } from '@services/leads/ConversionService'
import { counted } from '../../utils/analytics/CountedUtility.js'
import { IS_SECOND_SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'
// Read as text, so the studio's build, which never draws it, carries none of it.
import secondLook from '../../styles/taylorwebsite.css?inline'

// `/api/live-chat` is not in the second site's `apiAllowlist`; skipping the mount saves a 404 on every page.
const HAS_ASSISTANT = !IS_SECOND_SITE

const ACCOUNT_VIEWS = ['Login', 'Welcome', 'ForgotPassword', 'ResetPassword']

// At module level so it stays one function for the life of the page: an inline arrow would rebuild the
// piece on each navigation. Gated on the constant so a build without the assistant leaves the chunk out entirely.
const loadLiveChat = HAS_ASSISTANT ? () => import('./LiveChat') : null

/**
 * Page key for the transition and scroll reset: every console URL counts as one page.
 * @param {string} pathname
 */
function pageKeyFor(pathname) {
  const views = matchViewKeys(pathname)
  if (views.includes('Console')) return '/console'
  return pathname
}

// Read from the surrounding landmark so any phone link is reported without labeling it.
function placeOf(link) {
  const named = link.closest('[data-call-place]')
  if (named) return named.dataset.callPlace
  if (link.closest('nav')) return 'nav'
  if (link.closest('footer')) return 'footer'
  if (link.closest('[role="dialog"]')) return 'chat'
  return 'page'
}

// Sits inside the route's suspense boundary: the old page's fade never ends while the next
// route's chunk is loading. The path comes from the router because props stay frozen to the old page.
function Arrival({ onArrive }) {
  const { pathname } = useLocation()
  const page = pageKeyFor(pathname)
  useEffect(() => {
    onArrive(page)
  }, [page, onArrive])
  return null
}

export default function Layout() {
  const location = useLocation()
  // Uses the route table, not the path text: an unknown `/console/...` URL is the not-found page,
  // which is prerendered with the bar and footer and must hydrate with them.
  const views = matchViewKeys(location.pathname)
  const isConsole = views.includes('Console')
  // The account screens wear the public look and draw their own way home.
  const isAuth = ACCOUNT_VIEWS.some(key => views.includes(key))
  const bare = isConsole || isAuth

  useEffect(() => {
    document.querySelector('meta[name="theme-color"]').content = isConsole ? '#141413' : '#ffffff'
  }, [isConsole])

  const mainRef = useRef(null)
  // Holds the deferred pieces until hydration. The prerender resolves lazy imports once per process,
  // so ungated they would appear on some prerendered pages and break hydration.
  const [adopted, setAdopted] = useState(false)
  useEffect(() => setAdopted(true), [])

  // The head pixel counts only the first page. Keyed on location.key so a repeat visit counts again;
  // the last key is kept so an effect that runs twice reports once.
  const lastPage = useRef(location.key)
  useEffect(() => {
    if (lastPage.current === location.key) return
    lastPage.current = location.key
    recordPageView()
  }, [location.key])

  // Calls leave no server trace, so taps on any `tel:` link are reported. Capture phase because the
  // dialer can take over before bubbling. `counted` skips the console, matching the tag in the head.
  useEffect(() => {
    const tapped = event => {
      const node = event.target
      const from = node?.nodeType === 1 ? node : node?.parentElement
      const link = from?.closest?.('a[href^="tel:"]')
      if (!link) return
      if (!counted(window.location.pathname)) return
      recordCall(placeOf(link))
    }
    document.addEventListener('click', tapped, true)
    return () => document.removeEventListener('click', tapped, true)
  }, [])

  const routeKey = pageKeyFor(location.pathname)

  // The first page is skipped because the browser restores its scroll. Kept here because Arrival remounts on every page.
  const arrivedAt = useRef(null)

  const arrive = useCallback(page => {
    const landing = arrivedAt.current === null
    const again = arrivedAt.current === page
    arrivedAt.current = page
    if (landing || again) return
    if (window.location.hash) return
    // Instant: the root scrolls smoothly for in-page links, which would animate the whole page past.
    window.scrollTo({ top: 0, behavior: 'instant' })
    // Otherwise keyboard and screen reader focus stays on the old page's nav link.
    mainRef.current?.focus({ preventScroll: true })
  }, [])

  return (
    <div className={`min-h-dvh text-ink-paper ${isConsole ? '' : 'tu-shell'}`.trim()}>
      {IS_SECOND_SITE && (
        <style href="taylorwebsite" precedence="site">
          {secondLook}
        </style>
      )}
      <a
        href="#main-content"
        className="sr-only transition-colors duration-200 ease-out-soft hover:bg-[color:var(--accent-fill-hi)] focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[var(--z-skip)] focus:rounded-[var(--r-control)] focus:bg-[color:var(--accent-fill)] focus:px-4 focus:py-2.5 focus:text-[15px] focus:font-semibold focus:text-[color:var(--on-accent)]"
      >
        Skip to Main Content
      </a>
      {!bare && <Navigation />}
      <main id="main-content" ref={mainRef} tabIndex={-1} className={isConsole ? undefined : 'tu'}>
        <div key={routeKey}>
          <Suspense fallback={<DeferredWaiting />}>
            <Arrival onArrive={arrive} />
            <Outlet />
          </Suspense>
        </div>
      </main>
      {!bare && <Footer />}
      {/* Each has its own boundary inside `LateChrome`: the route boundary reloads the page on a
          failed chunk, and these are not the page. */}
      {HAS_ASSISTANT && !bare && adopted && (
        <LateChrome load={loadLiveChat} startOpen={location.pathname === '/live'} />
      )}
    </div>
  )
}
