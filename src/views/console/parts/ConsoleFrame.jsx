import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import SEO from '@components/seo/SEO'
import { breadcrumbSchema } from '@constants/seo/SEOConstants'
import ConsoleShell from '@components/accounts/ConsoleShell'
import Waiting from '@components/app-shell/Waiting'
import { useDeferredWait } from '@hooks/chrome/useDeferredWait'
import { useToast } from '@hooks/chrome/useToast'
import { faultMessage } from '@utils/errors/FaultUtility'
import { SUPPORT_EMAIL } from '@constants/navigation/NavigationConstants'
import { useAnalyticsFeed } from '@hooks/console/useAnalyticsFeed'
import { useLiveSignal } from '@hooks/console/useLiveSignal'
import { SAMPLE_BUSINESS, usePreviewClient } from '@hooks/console/usePreviewClient'
import { useSession } from '@hooks/sessions/useSession'
import { askWithLadder } from '@services/sessions/SessionReadService'
import { supabase } from '@services/supabase/SupabaseService'
import { ConsoleBar } from './shell/ConsoleBar'
import { ConsoleSidebar } from './shell/ConsoleSidebar'
import { ConsoleStrip } from './shell/ConsoleStrip'
import {
  menuSections,
  SECTIONS,
  sectionHref,
} from '../../../constants/console/ConsoleSectionConstants'
import PreviewStrip from './shell/PreviewStrip'
import { Panel } from '../../../components/console/ConsoleUI'
import { Figures } from './Figures'
import {
  bucketLabel,
  bucketTitle,
  compactCount,
  duration,
  fullCount,
  percent,
} from '../../../utils/analytics/AnalyticsFormatUtility'
import { withCountedPages } from '../../../utils/analytics/CountedUtility'

// Only the caption on the first frame uses this; the payload's real window replaces it.
const LIVE_WINDOW_SECONDS = 90

// Live data re-reads on every collector signal; the poll catches visitors who leave silently and dropped sockets.
const LIVE_POLL_MS = 5_000
const SITE_POLL_MS = 30_000
const OVERVIEW_POLL_MS = 60_000

// Windowed reads cost the database far more, so a burst of signals triggers one re-read, not many.
const SITE_AFTER_SIGNAL_MS = 10_000
const OVERVIEW_AFTER_SIGNAL_MS = 30_000

function liveWindowLabel(seconds) {
  const whole = Math.max(1, Math.round(seconds))
  return whole < 120 ? `last ${whole} seconds` : `last ${Math.round(whole / 60)} minutes`
}

// Without this toast, being signed out looks like being thrown out for no reason.
const SESSION_GONE = 'Your session ended. Sign in to pick up where you were.'

// Different from SESSION_GONE: the session's state is unknown, not over.
const SESSION_UNREAD = 'Your session could not be checked. Your connection dropped, so try again.'

// Only reachable while a new route is being added to SECTIONS.
const CONSOLE_META =
  'The traffic and uptime figures for every site TaylorURL builds and looks after: who is reading, which pages they open, and where they arrive from.'

const NARROW_KEY = 'taylorurl_console_narrow'

// Stored as IDs joined by commas; empty means every site.
const SCOPE_KEY = 'taylorurl_console_scope'

// Read after the first render, not during it: routes are prerendered with the defaults, and a
// first render that differs makes React throw away the served HTML.
function storedNarrow() {
  try {
    return window.localStorage.getItem(NARROW_KEY) === 'true'
  } catch {
    // Private browsing refuses the read.
    return false
  }
}

function storedScope() {
  try {
    const held = window.localStorage.getItem(SCOPE_KEY) || ''
    return held.split(',').filter(Boolean)
  } catch {
    return []
  }
}

export default function ConsoleFrame() {
  const {
    session,
    checking,
    mfaPending,
    unreachable: sessionUnread,
    retryRead,
    signOut,
    email,
  } = useSession()
  const toast = useToast()
  // Skips the waiting screen for fast session reads, and keeps it up long enough to read once shown.
  const sessionWait = useDeferredWait(checking)
  const location = useLocation()
  const token = session?.access_token ?? null
  const [days, setDays] = useState(7)
  const [siteIds, setSiteIds] = useState([])
  const [narrow, setNarrow] = useState(false)
  // The save effects would overwrite stored settings with defaults on the first commit, so they wait for this.
  const [adopted, setAdopted] = useState(false)
  const [drawer, setDrawer] = useState(false)

  // A set of two or more has no single siteId, so sections use their account-wide reading over the set.
  const siteId = siteIds.length === 1 ? siteIds[0] : null
  // The joined string is the memo key: a rebuilt array would restart the poll every render.
  const scopeKey = siteIds.join(',')

  const overviewParams = useMemo(() => ({ days }), [days])
  const siteParams = useMemo(
    () => ({ sites: scopeKey ? scopeKey.split(',') : [], days }),
    [scopeKey, days]
  )

  const live = useAnalyticsFeed({ token, view: 'live', intervalMs: LIVE_POLL_MS })
  const overview = useAnalyticsFeed({
    token,
    view: 'overview',
    params: overviewParams,
    intervalMs: OVERVIEW_POLL_MS,
  })
  const site = useAnalyticsFeed({
    token,
    view: 'site',
    params: siteParams,
    intervalMs: SITE_POLL_MS,
  })

  // signedInRole is the real role; `role` is what the console draws for, which is 'client' in an admin
  // preview. The feeds keep polling in preview because the real role comes from the overview read.
  const signedInRole = overview.data?.role
  const { preview, enterPreview, leavePreview } = usePreviewClient(signedInRole)

  // Preview sites on *.taylorurl.com read this cookie and skip counting staff visits.
  useEffect(() => {
    if (signedInRole !== 'admin') return
    if (!window.location.hostname.endsWith('taylorurl.com')) return
    document.cookie =
      'tu_staff=1; domain=.taylorurl.com; path=/; max-age=315360000; samesite=lax; secure'
  }, [signedInRole])

  // Nothing is set when nothing is stored, so a first visit skips a second render.
  useEffect(() => {
    setAdopted(true)
    const held = storedScope()
    if (held.length) setSiteIds(held)
    if (storedNarrow()) setNarrow(true)
  }, [])

  useEffect(() => {
    if (!adopted) return
    try {
      window.localStorage.setItem(NARROW_KEY, String(narrow))
    } catch {
      // Private browsing refuses the write; the column starts wide next time.
    }
  }, [adopted, narrow])

  useEffect(() => {
    setDrawer(false)
  }, [location.pathname])

  // The work region scrolls, not the window, so a route change must reset it. Focus moves too, so
  // keyboard users are not left in the sidebar.
  const workRef = useRef(null)
  const arrived = useRef(false)
  useEffect(() => {
    if (!arrived.current) {
      arrived.current = true
      return
    }
    workRef.current?.scrollTo({ top: 0 })
    workRef.current?.focus({ preventScroll: true })
  }, [location.pathname])

  const role = preview ? 'client' : signedInRole
  const liveSites = useMemo(() => live.data?.sites || [], [live.data])
  const sites = useMemo(() => {
    const rows = overview.data?.sites || []
    // The live count refreshes more often than the overview, so the "now" column uses it.
    return rows.map(row => ({
      ...row,
      live: liveSites.find(entry => entry.site_id === row.site_id)?.live ?? row.live,
    }))
  }, [overview.data, liveSites])

  // The overview empties during every window change, which made the scope blink to All Sites.
  // This holds the last known list for "which sites exist"; figures still come from `sites`.
  const known = useRef([])
  if (sites.length) known.current = sites
  const knownSites = sites.length ? sites : known.current

  // Listens on every site, not just the scope: the strip and sites table read all of them.
  const signalled = useRef({ site: 0, overview: 0 })
  const onSignal = useCallback(() => {
    live.refresh()
    const at = Date.now()
    if (at - signalled.current.site >= SITE_AFTER_SIGNAL_MS) {
      signalled.current.site = at
      site.refresh()
    }
    if (at - signalled.current.overview >= OVERVIEW_AFTER_SIGNAL_MS) {
      signalled.current.overview = at
      overview.refresh()
    }
  }, [live, site, overview])
  useLiveSignal({
    siteIds: knownSites.map(row => row.site_id),
    enabled: Boolean(token),
    onSignal,
  })

  // One site scopes itself. A stored site the account can no longer see is dropped. Waits for an
  // actual answer, so a down collector returning nothing does not wipe the stored scope.
  useEffect(() => {
    if (!overview.data) return
    if (!sites.length) {
      if (siteIds.length) setSiteIds([])
      return
    }
    if (sites.length === 1) {
      if (scopeKey !== sites[0].site_id) setSiteIds([sites[0].site_id])
      return
    }
    // Drop only the missing sites, keeping a comparison the reader set up.
    const held = siteIds.filter(id => sites.some(row => row.site_id === id))
    if (held.length !== siteIds.length) setSiteIds(held)
  }, [overview.data, siteIds, scopeKey, sites])

  useEffect(() => {
    if (!adopted) return
    try {
      if (scopeKey) window.localStorage.setItem(SCOPE_KEY, scopeKey)
      else window.localStorage.removeItem(SCOPE_KEY)
    } catch {
      // Private browsing refuses the write; the console opens on every site next time.
    }
  }, [adopted, scopeKey])

  const pickSite = useCallback(next => {
    setSiteIds(next === null ? [] : [next])
  }, [])

  // Removing the last site leaves an empty set, which means the whole account.
  const toggleSite = useCallback(id => {
    setSiteIds(held => (held.includes(id) ? held.filter(one => one !== id) : [...held, id]))
  }, [])

  // Uses the held site list, so the name does not drop to "all" while the window reloads.
  const scopeName = siteId ? (knownSites.find(row => row.site_id === siteId)?.name ?? null) : null

  // Older rows still include the console's own pages, so they are filtered here, in one place for
  // every section. Rows only name their site across several, so the scoped read passes the name in.
  const detail = useMemo(() => withCountedPages(site.data, scopeName), [site.data, scopeName])
  const totals = detail?.totals || overview.data?.totals
  // Read from the payload so the caption always matches the window the count was taken over.
  const liveWindow = liveWindowLabel(
    live.data?.window_seconds ??
      (live.data?.window_minutes ? live.data.window_minutes * 60 : LIVE_WINDOW_SECONDS)
  )
  const liveNow = siteIds.length
    ? liveSites
        .filter(entry => siteIds.includes(entry.site_id))
        .reduce((sum, entry) => sum + (entry.live || 0), 0)
    : (live.data?.total ?? 0)
  // Loading until both reads answer; waiting on only the first showed zeros before the real figures.
  const loading = site.loading || overview.loading
  const liveLoading = live.loading
  const feedError = site.error || overview.error
  const unreachable = Boolean(feedError) && !loading && !detail && !overview.data
  const unassigned = role === 'client' && !overview.loading && !sites.length

  const sections = useMemo(
    () => menuSections({ signedIn: Boolean(session), role }),
    [session, role]
  )

  // Re-reads every feed: the header and the table use different feeds, so one alone leaves half refused.
  const refresh = useCallback(
    () => Promise.all([live.refresh(), overview.refresh(), site.refresh()]),
    [live, overview, site]
  )

  const refused = live.rejected || overview.rejected
  const recovering = useRef(false)
  useEffect(() => {
    // A refused read is usually a stale token, so refresh first. Only a refresh that is answered
    // with a refusal proves the session is gone; signing out on the first refusal locked readers out.
    if (!refused || !session || recovering.current) return
    recovering.current = true
    // Signing out can be refused too, which would run this twice; the toast shows once.
    let spoken = false
    const ended = cause => {
      if (!spoken) {
        spoken = true
        toast(faultMessage(cause, SESSION_GONE), 'error')
      }
      return signOut()
    }
    // Retries before believing anything: one dropped request used to sign out a valid session.
    askWithLadder(() => supabase.auth.refreshSession())
      .then(({ answer, cause, unreachable: lost }) => {
        // No answer after every retry: the session is unknown, not over, so it is kept.
        if (lost) return undefined
        if (cause || !answer?.data?.session) return ended(cause)
        return refresh()
      })
      .catch(ended)
      .finally(() => {
        recovering.current = false
      })
  }, [refused, session, signOut, refresh, toast])

  // Some hosts add a trailing slash, which would match no section and send signed-out readers away.
  const here = location.pathname.replace(/\/+$/, '') || '/'

  // Each section gets its own title and description; otherwise crawlers see a dozen copies of one page.
  const section = useMemo(() => SECTIONS.find(entry => sectionHref(entry) === here), [here])
  const sectionTitle = section ? section.title || `${section.label} - Console` : 'Console'
  const head = {
    // Lets an admin tell a preview tab from the real console in the tab strip.
    title: preview ? `Client Preview - ${sectionTitle}` : sectionTitle,
    description: section ? section.meta : CONSOLE_META,
  }

  const figures = section?.figures !== false && !section?.account

  // On sections that read no traffic feed, the window and refresh controls are hidden: they would move nothing.
  const traffic = !section?.account

  // Status is the only public section: it shows the uptime monitor, nothing account-specific.
  const onStatus = here === '/console/status'

  // A session still owing a second factor is treated as signed out until the code step.
  const publicOnly = !session || mfaPending

  // The collector keeps per-bucket counts for pageviews and sessions only, so only those two get a chart.
  const windowLabel = days === 1 ? 'last 24 hours' : `last ${days} days`
  const series = useMemo(
    () => detail?.series || overview.data?.series || [],
    [detail, overview.data]
  )
  const grain = detail?.grain || overview.data?.grain || 'day'

  const trafficFigures = useMemo(() => {
    const drawn = key =>
      series.length > 1
        ? {
            kind: 'series',
            points: series.map(point => ({
              at: bucketLabel(point.bucket, grain),
              value: point[key] || 0,
              text: fullCount(point[key] || 0),
            })),
          }
        : null

    const visitors = totals?.visitors || 0
    const fresh = Math.min(totals?.new_visitors || 0, visitors)
    const back = Math.max(0, visitors - fresh)
    const sessions = totals?.sessions || 0
    const pageviews = totals?.pageviews || 0
    const bounced = Math.round((sessions * (totals?.bounce_rate || 0)) / 100)
    const stayed = Math.max(0, sessions - bounced)
    const perVisitor = visitors ? pageviews / visitors : 0
    const perSession = sessions ? pageviews / sessions : 0
    const busiest = series.length
      ? series.reduce((top, point) => (point.pageviews > top.pageviews ? point : top))
      : null

    return [
      {
        key: 'live',
        label: 'Online Now',
        gloss:
          'People on the site right now, each counted once however many tabs, browsers or devices they have open on one connection.',
        value: String(liveNow),
        caption: 'updates as it happens',
        window: liveWindow,
        tone: liveNow > 0 ? 'accent' : 'plain',
        pulse: liveNow > 0,
        loading: live.loading,
      },
      {
        key: 'visitors',
        label: 'Visitors',
        gloss: 'People, counted once each however often they came back.',
        value: compactCount(visitors),
        caption: `${compactCount(fresh)} first time`,
        window: windowLabel,
        loading,
        facts: [
          [compactCount(fresh), 'first time'],
          [compactCount(back), 'came back'],
          perVisitor ? [perVisitor.toFixed(1), 'pages each'] : null,
        ].filter(Boolean),
        room: visitors
          ? {
              kind: 'parts',
              parts: [
                {
                  key: 'visitors',
                  label: 'First time',
                  value: fresh,
                  text: compactCount(fresh),
                  tone: 'accent',
                },
                { label: 'Came back', value: back, text: compactCount(back) },
              ],
            }
          : null,
      },
      {
        key: 'pageviews',
        label: 'Pageviews',
        gloss:
          'Every page a visit opened, each counted once in that visit however often it was reopened.',
        value: compactCount(pageviews),
        caption: perVisitor ? `${perVisitor.toFixed(1)} per visitor` : null,
        window: windowLabel,
        loading,
        facts: [
          perVisitor ? [perVisitor.toFixed(1), 'per visitor'] : null,
          perSession ? [perSession.toFixed(1), 'per session'] : null,
          busiest ? [bucketTitle(busiest.bucket, grain), 'busiest'] : null,
        ].filter(Boolean),
        room: drawn('pageviews'),
      },
      {
        key: 'sessions',
        label: 'Sessions',
        gloss: 'A visit, not a person. One person coming back twice is two.',
        value: compactCount(sessions),
        caption: perSession ? `${perSession.toFixed(1)} pages each` : null,
        window: windowLabel,
        loading,
        facts: [
          perSession ? [perSession.toFixed(1), 'pages each'] : null,
          [compactCount(bounced), 'left on the first page'],
          [duration(totals?.avg_session_ms), 'average length'],
        ].filter(Boolean),
        room: drawn('sessions'),
      },
      {
        key: 'avg',
        label: 'Avg Session',
        gloss: 'First hit to last, averaged across every session in the window.',
        value: duration(totals?.avg_session_ms),
        caption: sessions ? `across ${compactCount(sessions)} sessions` : null,
        window: windowLabel,
        loading,
      },
      {
        key: 'bounce',
        label: 'Bounce',
        gloss: 'The share of sessions that left after one page.',
        value: percent(totals?.bounce_rate),
        caption: sessions ? `${compactCount(bounced)} of ${compactCount(sessions)}` : null,
        window: windowLabel,
        loading,
        facts: [
          [compactCount(bounced), 'left on the first page'],
          [compactCount(stayed), 'opened another'],
        ],
        room: sessions
          ? {
              kind: 'parts',
              parts: [
                {
                  key: 'bounce',
                  label: 'Left after one',
                  value: bounced,
                  text: compactCount(bounced),
                  tone: 'warn',
                },
                { label: 'Opened another', value: stayed, text: compactCount(stayed) },
              ],
            }
          : null,
      },
    ]
  }, [grain, live.loading, liveNow, liveWindow, loading, series, totals, windowLabel])

  // Status needs no session, so crawlers and first paint get the board instead of the wait.
  if (sessionWait.blocked && !onStatus) {
    return (
      <ConsoleShell>
        <SEO title={head.title} description={head.description} path={location.pathname} noIndex />
        <Waiting visible={sessionWait.visible} label="Checking your session" />
      </ConsoleShell>
    )
  }

  // Every retry failed, so the session is unknown, not signed out: offer a retry, not the sign-in form.
  if (sessionUnread && !session && !onStatus) {
    return (
      <ConsoleShell>
        <SEO title={head.title} description={head.description} path={location.pathname} noIndex />
        <div
          role="alert"
          className="flex min-h-dvh flex-col items-center justify-center gap-6 px-6 text-center"
        >
          <p className="section-label text-accent">Connection Lost</p>
          <h1 className="display-5 max-w-md font-semibold leading-[1.1] tracking-tightest [text-wrap:balance]">
            {faultMessage(null, SESSION_UNREAD)}
          </h1>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <button className="btn btn-primary" type="button" onClick={retryRead}>
              Try Again
            </button>
            <a className="btn btn-secondary" href="/console/status">
              Go to Status
            </a>
          </div>
        </div>
      </ConsoleShell>
    )
  }

  if (publicOnly && !checking) {
    if (here === '/console') return <Navigate to="/console/status" replace />
    if (!onStatus) return <Navigate to="/login" state={{ from: here }} replace />
  }

  // Admin sections are blocked by address too, not only hidden from the menu. Waits for the role,
  // which comes with the overview read, so an admin is not kicked out on refresh.
  const roleKnown = preview || Boolean(overview.data)
  if (!publicOnly && roleKnown && role !== 'admin' && section?.admin) {
    return <Navigate to="/console" replace />
  }

  // The stored scope belongs to the admin, so a preview hides it instead of clearing it.
  const shownSites = publicOnly || preview ? [] : knownSites
  const shownScope = preview ? [] : siteIds
  const shownName =
    shownScope.length === 1
      ? (shownSites.find(row => row.site_id === shownScope[0])?.name ?? null)
      : null
  const scopeLabel = shownName
    ? shownName
    : shownScope.length
      ? `${shownScope.length} of ${shownSites.length} Sites`
      : 'All Sites'

  const inScope = siteIds.length ? sites.filter(row => siteIds.includes(row.site_id)) : sites

  const context = {
    bulk: !siteId,
    detail,
    knownSites,
    live,
    liveLoading,
    liveNow,
    liveSites,
    loading,
    overview,
    inScope,
    role,
    scopeLabel,
    scopeName,
    siteId,
    siteIds,
    unreachable,
    windowLabel,
  }

  // Account-level sections have no site scope, so the line names the account instead of a site.
  const chooseScope = !publicOnly && section?.scope !== false
  const scopeLine = publicOnly
    ? 'Every site under care'
    : section?.scope === false
      ? email || 'This account'
      : scopeLabel

  return (
    <ConsoleShell>
      <SEO
        title={head.title}
        description={head.description}
        path={location.pathname}
        noIndex={!onStatus}
        schema={
          onStatus
            ? [
                breadcrumbSchema([
                  { name: 'Home', path: '/' },
                  { name: 'Console', path: '/console' },
                  { name: 'Status', path: '/console/status' },
                ]),
              ]
            : undefined
        }
      />

      {/* `display: contents` without a preview, so the frame's grid is untouched. With one, the strip
          and frame share the window: overlaying covers the account panel, pushing down cuts off the last row. */}
      <div className="console-previewing" data-on={preview}>
        {preview ? <PreviewStrip business={SAMPLE_BUSINESS} onLeave={leavePreview} /> : null}

        <div className="console-frame" data-narrow={narrow} data-drawer={drawer}>
          <div className="console-rail">
            <ConsoleSidebar
              sections={sections}
              collapsed={narrow}
              onToggle={() => setNarrow(open => !open)}
              email={publicOnly ? null : email}
              role={role}
              sites={shownSites}
              siteIds={shownScope}
              scopeLabel={scopeLabel}
              onPickSite={pickSite}
              onToggleSite={toggleSite}
              onSignOut={signOut}
              canPreview={signedInRole === 'admin'}
              preview={preview}
              onPreview={enterPreview}
            />
          </div>
          <button
            type="button"
            className="console-scrim"
            aria-label="Close the Menu"
            onClick={() => setDrawer(false)}
          />

          <div className="console-main">
            <ConsoleBar
              title={publicOnly ? 'System Status' : section?.label || 'Overview'}
              group={section?.group}
              drawer={drawer}
              onDrawer={() => setDrawer(open => !open)}
              sites={shownSites}
              siteIds={shownScope}
              scopeLabel={scopeLabel}
              onPickSite={pickSite}
              onToggleSite={toggleSite}
              chooseScope={chooseScope}
              scopeLine={scopeLine}
              days={days}
              onPickWindow={setDays}
              traffic={traffic}
              publicOnly={publicOnly}
              reading={loading || liveLoading}
              signInTo={here}
            />

            <ConsoleStrip sections={sections} />

            <div className="console-work" ref={workRef} tabIndex={-1}>
              {publicOnly || !figures ? null : unassigned ? (
                <Panel title="Your Sites">
                  <p className="px-5 py-10 text-center text-[13px] text-paper-soft">
                    No sites are linked to this account yet.{' '}
                    <a
                      href={`mailto:${SUPPORT_EMAIL}`}
                      className="text-accent hover:text-[color:var(--accent-hi)]"
                    >
                      Ask us to connect yours
                    </a>{' '}
                    and its figures appear here.
                  </p>
                </Panel>
              ) : (
                <Figures
                  figures={trafficFigures}
                  pinned="visitors"
                  busy={loading || live.loading}
                />
              )}
              <div key={location.pathname} className="console-section">
                <Outlet context={context} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </ConsoleShell>
  )
}
