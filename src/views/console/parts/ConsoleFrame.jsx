import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import SEO from '@components/seo/SEO'
import { breadcrumbSchema } from '@utils/seo/SchemaUtility'
import ConsoleShell from '@components/accounts/ConsoleShell'
import Waiting from '@components/app-shell/Waiting'
import { useDeferredWait } from '@hooks/chrome/useDeferredWait'
import { useToast } from '@hooks/chrome/useToast'
import { faultMessage } from '@utils/errors/FaultUtility'
import { useAnalyticsFeed } from '@hooks/console/useAnalyticsFeed'
import { useLiveSignal } from '@hooks/console/useLiveSignal'
import { SAMPLE_BUSINESS } from '@constants/console/PreviewConstants'
import { usePreviewClient } from '@hooks/console/usePreviewClient'
import { useSession } from '@hooks/sessions/useSession'
import { askWithLadder } from '@services/sessions/SessionReadService'
import { supabase } from '@services/supabase/SupabaseService'
import { ConnectionLost } from './shell/ConnectionLost'
import { ConsoleBar } from './shell/ConsoleBar'
import { ConsoleSidebar } from './shell/ConsoleSidebar'
import { ConsoleStrip } from './shell/ConsoleStrip'
import { SECTIONS } from '../../../constants/console/ConsoleSectionConstants'
import { menuSections, sectionHref } from '../../../utils/console/ConsoleSectionUtility'
import PreviewStrip from './shell/PreviewStrip'
import { UnassignedNotice } from './shell/UnassignedNotice'
import { Figures } from './Figures'
import { trafficFiguresOf } from '../../../utils/analytics/TrafficFigureUtility'
import { withCountedPages } from '../../../utils/analytics/CountedUtility'
import {
  keepNarrow,
  keepScope,
  storedNarrow,
  storedScope,
} from '../../../services/console/ConsoleStorageService'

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

// Only reachable while a new route is being added to SECTIONS.
const CONSOLE_META =
  'The traffic and uptime figures for every site TaylorURL builds and looks after: who is reading, which pages they open, and where they arrive from.'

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

  // Nothing is set when nothing is stored, so a first visit skips a second render.
  useEffect(() => {
    setAdopted(true)
    const held = storedScope()
    if (held.length) setSiteIds(held)
    if (storedNarrow()) setNarrow(true)
  }, [])

  useEffect(() => {
    if (!adopted) return
    keepNarrow(narrow)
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

  // The overview empties during every window change, which would make the scope blink to All Sites.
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
    keepScope(scopeKey)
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
  // Loading until both reads answer; waiting on only the first would show zeros before the real figures.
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
    // with a refusal proves the session is gone; signing out on the first refusal would
    // lock readers out.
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
    // Retries before believing anything: one dropped request must not sign out a valid session.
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

  const trafficFigures = useMemo(
    () =>
      trafficFiguresOf({
        grain,
        liveLoading: live.loading,
        liveNow,
        liveWindow,
        loading,
        series,
        totals,
        windowLabel,
      }),
    [grain, live.loading, liveNow, liveWindow, loading, series, totals, windowLabel]
  )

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
        <ConnectionLost onRetry={retryRead} />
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
    days,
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
                <UnassignedNotice />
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
