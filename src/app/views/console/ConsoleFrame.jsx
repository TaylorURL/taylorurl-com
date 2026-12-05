import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { m } from 'framer-motion'
import Seo from '@components/Seo'
import { breadcrumbSchema } from '@constants/seo'
import { fadeInUp, settleIn } from '@constants/animations'
import ConsoleShell from '@components/ConsoleShell'
import PageTransition from '@components/PageTransition'
import Waiting from '@components/Waiting'
import { useDeferredWait } from '@hooks/useDeferredWait'
import { SUPPORT_EMAIL } from '@constants/navigation'
import { useAnalyticsFeed } from '@hooks/useAnalytics'
import { useProjectFeed } from '@hooks/useProjectFeed'
import { useSession } from '@hooks/useSession'
import { THEMES, useTheme } from '@hooks/useTheme'
import { supabase } from '@data/supabaseClient'
import { ConsoleBar } from './ConsoleBar'
import { ConsoleSidebar } from './ConsoleSidebar'
import { ConsoleSearch } from './ConsoleSearch'
import { menuSections, SECTIONS, sectionHref } from './lib/sections'
import ProjectChecklist from './ProjectChecklist'
import { currentProject, inOnboarding } from './lib/stages'
import { Panel, StatCard } from './ui'
import { ShortcutSheet } from './shortcuts'
import { useConsoleShortcuts } from './lib/useConsoleShortcuts'
import { compactCount, duration, percent } from '../analytics/lib/format'

// Live figures move on their own; the windowed ones only move as hits land in
// them, and a 30-day total does not change visibly in thirty seconds.
const LIVE_POLL_MS = 10_000
const SITE_POLL_MS = 30_000
const OVERVIEW_POLL_MS = 60_000

// The head description a console URL falls back to when it matches no listed
// section, which is only reachable while a route is being added.
const CONSOLE_META =
  'The traffic and uptime figures for every site TaylorURL builds and looks after: who is reading, which pages they open, and where they arrive from.'

// The column width survives a reload, because a reader who narrowed it once
// narrowed it for a reason and re-narrowing it every visit is the console
// arguing with them.
const NARROW_KEY = 'taylorurl_console_narrow'

// So does the scope. A reader who came back to look at one site is coming back
// to the same site, and a console that reopens on the whole account every time
// makes them pick it again before they can read anything.
//
// It is stored as the ids joined by commas, and an empty store is every site.
// A single id therefore reads the same written by the version that stored one
// site and by the one that stores a set, which is what carries a scope across
// the change rather than dropping the reader back on the whole account.
const SCOPE_KEY = 'taylorurl_console_scope'

function storedNarrow() {
  try {
    return window.localStorage.getItem(NARROW_KEY) === 'true'
  } catch {
    // Private browsing refuses the read; the wide column is the right default.
    return false
  }
}

function storedScope() {
  try {
    const held = window.localStorage.getItem(SCOPE_KEY) || ''
    return held.split(',').filter(Boolean)
  } catch {
    // The account opens on every site, which is where a first visit starts.
    return []
  }
}

export default function ConsoleFrame() {
  const { session, checking, mfaPending, signOut, email } = useSession()
  // A session already in storage comes back in a few milliseconds, which is
  // shorter than the line saying so takes to read. This decides whether it is
  // worth drawing at all, and keeps it on screen long enough to be read once it
  // has been.
  const sessionWait = useDeferredWait(checking)
  // Whether the reader was actually shown the wait. The console resolves in
  // over the line it replaces only for someone who watched that line; a session
  // read back before the placeholder was ever drawn has nothing to resolve from
  // and the screen is simply there. It also keeps the opening state out of the
  // prerendered status board, which is the one console page a crawler reads and
  // must not arrive at transparent.
  const waited = useRef(false)
  if (sessionWait.visible) waited.current = true
  const location = useLocation()
  const token = session?.access_token ?? null
  const [days, setDays] = useState(7)
  const [siteIds, setSiteIds] = useState(storedScope)
  const [path, setPath] = useState(null)
  const [narrow, setNarrow] = useState(storedNarrow)
  const [drawer, setDrawer] = useState(false)
  const [searching, setSearching] = useState(false)
  const { choice, setChoice } = useTheme()

  // What the scope comes to for the rest of the console. One site is still one
  // site, so every section that reads `siteId` reads what it always did; a set
  // of two carries no single id, and the sections fall to the reading they use
  // for the account - over the two sites the feed was narrowed to.
  const siteId = siteIds.length === 1 ? siteIds[0] : null
  // The identity of the scoped feed. The joined string is what the memo hangs
  // on, since an array rebuilt each render would restart the poll every tick.
  const scopeKey = siteIds.join(',')

  const overviewParams = useMemo(() => ({ days }), [days])
  const siteParams = useMemo(
    () => ({ sites: scopeKey ? scopeKey.split(',') : [], days, path }),
    [scopeKey, days, path]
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

  // The builds this account has paid for. Read for everybody rather than only
  // for a client, because whether there is one is the question being asked and
  // an account cannot be sorted into having a project before it is answered.
  const projectFeed = useProjectFeed({ token, enabled: Boolean(token) })

  useEffect(() => {
    try {
      window.localStorage.setItem(NARROW_KEY, String(narrow))
    } catch {
      // Nothing to do; the column simply starts wide next time.
    }
  }, [narrow])

  // The drawer is a phone control and a route change is what it was opened to
  // do, so arriving somewhere closes it.
  useEffect(() => {
    setDrawer(false)
    setSearching(false)
  }, [location.pathname])

  // The work region scrolls, not the document, so the window scroll a page
  // change performs never reaches it: without this a section opened from
  // halfway down the last one opens halfway down itself. It waits for the
  // outgoing section to fade rather than running on the URL change, so the
  // region does not jump under a reader who is still looking at it, and focus
  // follows the scroll for the same reason it does everywhere else on the
  // site - without it a reader on the keyboard is left in the column they
  // navigated from and has to tab back across to the work.
  const workRef = useRef(null)
  const arriveInSection = useCallback(() => {
    workRef.current?.scrollTo({ top: 0 })
    workRef.current?.focus({ preventScroll: true })
  }, [])

  const role = overview.data?.role
  const liveSites = useMemo(() => live.data?.sites || [], [live.data])
  const sites = useMemo(() => {
    const rows = overview.data?.sites || []
    // The live count refreshes six times more often than the overview, so a
    // column headed "now" takes it from the live feed rather than showing a
    // minute-old figure.
    return rows.map(row => ({
      ...row,
      live: liveSites.find(entry => entry.site_id === row.site_id)?.live ?? row.live,
    }))
  }, [overview.data, liveSites])

  // Which sites the account holds, as last read.
  //
  // The overview is keyed on the window, so moving from 7 days to 30 empties
  // `sites` for the length of the read - and which sites exist is not a fact
  // about the window. Deriving the chooser, the heading and every "which site"
  // branch from the empty list made the console blink to All Sites and back on
  // every window button, and took the status board's scope and the Google
  // section's scoped reading with it.
  //
  // The figures on these rows still belong to the window and are read through
  // `sites`, which waits. This answers the other question only: what there is.
  const known = useRef([])
  if (sites.length) known.current = sites
  const knownSites = sites.length ? sites : known.current

  // What the console picks on its own, before anybody touches the chooser.
  //
  // One site is its own scope: selecting it by hand every visit would be a step
  // with one option, which is not a choice. Several sites open on all of them,
  // which is the reading that answers "how is everything doing" - and the one a
  // reader can narrow in a click.
  //
  // A remembered site the account can no longer see is dropped rather than
  // held: it scopes every section to a site whose figures the collector will
  // not answer for, which reads as a console that has gone empty.
  // It waits for the overview to actually answer rather than for the list to be
  // non-empty: a collector that is down answers with nothing, and dropping a
  // remembered site over that would move the reader's scope every time the feed
  // hiccuped.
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
    // A site that has gone is dropped from the scope and the rest of it stands.
    // Clearing the whole selection because one member went would take away a
    // comparison the reader set up over the sites that are still there.
    const held = siteIds.filter(id => sites.some(row => row.site_id === id))
    if (held.length !== siteIds.length) setSiteIds(held)
  }, [overview.data, siteIds, scopeKey, sites])

  useEffect(() => {
    try {
      if (scopeKey) window.localStorage.setItem(SCOPE_KEY, scopeKey)
      else window.localStorage.removeItem(SCOPE_KEY)
    } catch {
      // Nothing to do; the console simply opens on every site next time.
    }
  }, [scopeKey])

  // Every chooser goes through here, so a site picked in the column, in the
  // palette, or under the heading lands the console in the same state. The path
  // filter belongs to the site it was set on and means nothing on the next one,
  // unless the thing picked was a page - a row on the account-wide Pages table
  // names a site and a path together, and arriving on the site without the page
  // is arriving somewhere the reader did not click.
  const pickSite = useCallback((next, nextPath = null) => {
    setSiteIds(next === null ? [] : [next])
    setPath(nextPath)
  }, [])

  /**
   * Adds a site to the scope or takes it out, leaving the rest of it alone.
   *
   * Taking the last one out is the whole account rather than nothing, since a
   * console showing no site at all is a console with nothing to read. The path
   * filter goes whenever the set changes: it was set on one site's pages and
   * means nothing across a different set of them.
   */
  const toggleSite = useCallback(id => {
    setSiteIds(held => (held.includes(id) ? held.filter(one => one !== id) : [...held, id]))
    setPath(null)
  }, [])

  // The breakdown read answers for one site when one is picked and for every
  // visible site when none is, so it is the source either way. Its `site` key
  // is null for the account-wide read, which is what the header reads to label
  // the scope.
  const detail = site.data || null
  const totals = detail?.totals || overview.data?.totals
  const liveForSite = useMemo(
    () => (siteId ? liveSites.find(entry => entry.site_id === siteId) : null),
    [liveSites, siteId]
  )
  // Across the scope rather than for one site or for the account, so a set of
  // two reads the two added together rather than the whole estate.
  const liveNow = siteIds.length
    ? liveSites
        .filter(entry => siteIds.includes(entry.site_id))
        .reduce((sum, entry) => sum + (entry.live || 0), 0)
    : (live.data?.total ?? 0)
  // Every section draws from both reads, and the breakdown is the slower of
  // the two. Waiting for only the one that happens to land first is what put
  // zeros and empty tables on screen ahead of the figures that fill them, so
  // the console is loading until both have answered the question being asked.
  const loading = site.loading || overview.loading
  const liveLoading = live.loading
  const feedError = site.error || overview.error
  const stale = feedError && (detail || overview.data)
  const unreachable = Boolean(feedError) && !loading && !detail && !overview.data
  const unassignedSites = role === 'client' && !overview.loading && !sites.length

  // A build in progress, and the one the tracker is about.
  //
  // Onboarding is held false while the read is still out. A console that
  // narrows itself to one section and then opens back up a second later has
  // taken the rest away in front of the reader, where one that opens whole and
  // narrows once is simply arriving.
  const project = currentProject(projectFeed.projects)
  const hasProject = Boolean(projectFeed.projects?.length)
  const onboarding = !projectFeed.loading && inOnboarding(projectFeed.projects)

  // An account whose site is still being made has not lost its sites, it has
  // not got one yet, and the tracker is already saying so in better words.
  const unassigned = unassignedSites && !hasProject

  // How many sites the console is showing: the set when one is chosen, every
  // site the account holds when none is, and unknown until the sites have been
  // read. It is what decides the sections that only answer across more than one.
  // Taken against the list that outlives the window's figures, so the sections
  // answering only across more than one site do not come and go on a re-read.
  const inView = overview.data ? siteIds.length || knownSites.length : undefined

  const sections = useMemo(
    () => menuSections({ signedIn: Boolean(session), role, inView, hasProject, onboarding }),
    [session, role, inView, hasProject, onboarding]
  )

  // One key re-reads everything on screen rather than the feed that happens to
  // own the section being looked at, because the header's figures come from a
  // different feed than the table underneath them.
  // It hands back the reads so the control that pressed it can wait on them:
  // a re-read button that cannot tell when it has finished has nothing to
  // report back and is a button that looks broken.
  const refresh = useCallback(
    () => Promise.all([live.refresh(), overview.refresh(), site.refresh()]),
    [live, overview, site]
  )

  // How current the figures are, as one date for the whole bar.
  //
  // The oldest of the three reads rather than the newest. Live re-reads every
  // ten seconds, so a bar reporting the newest would say "now" forever and
  // answer nothing; the oldest is the guarantee that actually holds, which is
  // that everything on screen is at least this current.
  const fetchedAt = useMemo(() => {
    const reads = [live.fetchedAt, overview.fetchedAt, site.fetchedAt].filter(Boolean)
    if (!reads.length) return null
    return reads.reduce((oldest, at) => (at < oldest ? at : oldest))
  }, [live.fetchedAt, overview.fetchedAt, site.fetchedAt])

  const refused = live.rejected || overview.rejected
  const recovering = useRef(false)
  useEffect(() => {
    // A refused read is usually a stale token rather than a dead account: the
    // browser is holding one issued before the account changed, and refreshing
    // it fixes the read without the reader doing anything.
    //
    // Signing out on the first refusal is what turned that into a locked door.
    // A token for an account that no longer exists refuses, the console ends
    // the session, and the next sign-in hands the same stale token straight
    // back to the same read, so the reader signs in and is thrown out again
    // with nothing on screen to say why. Only a refresh that itself fails
    // proves the session is gone, and that is the one case worth ending.
    if (!refused || !session || recovering.current) return
    recovering.current = true
    supabase.auth
      .refreshSession()
      .then(({ data, error }) => {
        if (error || !data?.session) return signOut()
        return refresh()
      })
      .catch(() => signOut())
      .finally(() => {
        recovering.current = false
      })
  }, [refused, session, signOut, refresh])

  const cycleTheme = () => setChoice(THEMES[(THEMES.indexOf(choice) + 1) % THEMES.length])

  const shortcuts = useConsoleShortcuts({
    openSearch: () => setSearching(true),
    toggleRail: () => setNarrow(open => !open),
  })

  // A path with a trailing slash is the same path. Some hosts add one on a
  // directory-style URL, and a section matched by string equality against the
  // unslashed form reads as no section at all - which sends a signed-out
  // reader away from the one page they are allowed to open.
  const here = location.pathname.replace(/\/+$/, '') || '/'

  // Every section is its own URL, so every section answers for its own head:
  // one title and one description each, taken from the same catalogue the menu
  // reads. Without it every console URL shares one title, and a crawler reading
  // them finds a dozen copies of the same page.
  const section = useMemo(() => SECTIONS.find(entry => sectionHref(entry) === here), [here])
  const head = {
    title: section ? section.title || `${section.label} — Console` : 'Console',
    description: section ? section.meta : CONSOLE_META,
  }

  // The strip is the account's traffic, so it belongs to the sections that
  // answer to traffic. A section that measures something else carries its own
  // figures in the same place rather than six that say nothing about it, and
  // the section that answers for the account measures no traffic at all.
  const figures = section?.figures !== false && !section?.account

  // The window, the re-read and the feed's own state all act on the traffic
  // feeds. On a section that reads none of them all three are controls that
  // move nothing on screen, which is worse than no control at all: pressing
  // one and seeing the page sit still reads as a page that is broken.
  const traffic = !section?.account

  // Status is the one section anyone may read: it is the uptime monitor's feed,
  // which says nothing about any one account. Everything else is an account's
  // own figures.
  const onStatus = here === '/console/status'
  const onProject = here === '/console/project'
  // A session that owes a second factor is a session that has not finished
  // arriving, so it opens what a signed-out visitor opens and is sent to the
  // code step on anything else.
  const publicOnly = !session || mfaPending

  // Status never waits on the session. It needs none, and the wait is what a
  // crawler and a first paint would otherwise both get instead of the board.
  if (sessionWait.blocked && !onStatus) {
    return (
      <ConsoleShell>
        <Seo title={head.title} description={head.description} path={location.pathname} noIndex />
        <Waiting visible={sessionWait.visible} label="Checking your session" />
      </ConsoleShell>
    )
  }

  if (publicOnly && !checking) {
    // A bare /console lands on the part a visitor can see; anything else asks
    // them to sign in and comes back to where they were headed.
    if (here === '/console') return <Navigate to="/console/status" replace />
    if (!onStatus) return <Navigate to="/login" state={{ from: here }} replace />
  }

  // While a site is being built, the console is the tracker.
  //
  // Not a lock so much as the only thing there is to say: every other section
  // reports traffic to a site that does not exist yet, and a reader who opens
  // Sources during week one is asking a question nothing can answer. Status
  // stays reachable because it needs no account and answers for the sites
  // already running.
  if (!publicOnly && onboarding && !onProject && !onStatus) {
    return <Navigate to="/console/project" replace />
  }

  // The site in scope, and the name it goes by. Every section reads these to
  // decide which of its two readings to draw, so the whole console turns on one
  // value rather than each section working it out from the id again. A scope of
  // two names neither of them: what the sections draw then is the reading they
  // use for more than one site, over the two the feeds were narrowed to.
  const scoped = siteId ? sites.find(row => row.site_id === siteId) : null
  // The name a scope goes by outlives the window's figures, so a section asking
  // which site it is answering for is never told "all of them" mid-read. The
  // count a set goes by is taken against the same list for the same reason.
  const scopeName = siteId ? (knownSites.find(row => row.site_id === siteId)?.name ?? null) : null
  const scopeLabel = scopeName
    ? scopeName
    : siteIds.length
      ? `${siteIds.length} of ${knownSites.length} Sites`
      : 'All Sites'
  const windowLabel = days === 1 ? 'last 24 hours' : `last ${days} days`

  // The sites the console is showing, which is the scope where one is set and
  // every site where none is. Sections draw their per-site lists from this, so
  // narrowing the scope narrows those lists without each of them filtering.
  const inScope = siteIds.length ? sites.filter(row => siteIds.includes(row.site_id)) : sites

  const context = {
    // More than one site on screen, which is when a row has to say which site
    // it belongs to. Two chosen sites need that as much as the whole account.
    bulk: !siteId,
    projectFeed,
    days,
    detail,
    knownSites,
    live,
    liveForSite,
    liveLoading,
    liveNow,
    liveSites,
    loading,
    overview,
    path,
    pickSite,
    inScope,
    role,
    scoped,
    scopeLabel,
    scopeName,
    sections,
    setPath,
    site,
    siteId,
    siteIds,
    sites,
    toggleSite,
    totals,
    unreachable,
    windowLabel,
  }

  // What the section underneath is answering about, and whether that is a
  // choice. Every section that reads a site has two readings - the one site, or
  // every site at once - so the line naming the scope is the control that moves
  // between them. The sections answering for the account have one reading, and
  // naming a site over a mailing list or a roll of accounts states a scope they
  // do not have and cannot be narrowed to.
  const chooseScope = !publicOnly && section?.scope !== false
  const scopeLine = publicOnly
    ? 'Every site under care'
    : section?.scope === false
      ? email || 'This account'
      : scopeLabel

  return (
    <ConsoleShell>
      <Seo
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

      <m.div
        className="console-frame"
        data-narrow={narrow}
        data-drawer={drawer}
        initial={waited.current ? settleIn.initial : false}
        animate={settleIn.animate}
        transition={settleIn.transition}
      >
        {/* The column is one element at every width: a rail on a desktop, and
            the same rail slid in from the edge on a phone, so a section reached
            on one is in the same place on the other. */}
        <div className="console-rail">
          <ConsoleSidebar
            sections={sections}
            collapsed={narrow}
            onToggle={() => setNarrow(open => !open)}
            email={publicOnly ? null : email}
            role={role}
            sites={publicOnly ? [] : knownSites}
            siteIds={siteIds}
            scopeLabel={scopeLabel}
            onPickSite={pickSite}
            onToggleSite={toggleSite}
            onSignOut={signOut}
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
            sites={publicOnly ? [] : knownSites}
            siteIds={siteIds}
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
            fetchedAt={fetchedAt}
            stale={Boolean(stale)}
            unreachable={unreachable}
            onRefresh={refresh}
            onSearch={() => setSearching(true)}
            onShortcuts={shortcuts.openSheet}
            onTheme={cycleTheme}
            theme={choice}
            signInTo={here}
          />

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
              <m.div {...fadeInUp} className="console-stats" aria-busy={loading || live.loading}>
                <StatCard
                  label="Online Now"
                  value={String(liveNow)}
                  caption="last five minutes"
                  tone={liveNow > 0 ? 'accent' : 'plain'}
                  pulse={liveNow > 0}
                  loading={live.loading}
                />
                <StatCard
                  label="Visitors"
                  value={compactCount(totals?.visitors)}
                  caption={`${compactCount(totals?.new_visitors)} first time`}
                  loading={loading}
                />
                <StatCard
                  label="Pageviews"
                  value={compactCount(totals?.pageviews)}
                  caption={windowLabel}
                  loading={loading}
                />
                <StatCard
                  label="Sessions"
                  value={compactCount(totals?.sessions)}
                  caption="visits, not people"
                  loading={loading}
                />
                <StatCard
                  label="Avg Session"
                  value={duration(totals?.avg_session_ms)}
                  caption="first hit to last"
                  loading={loading}
                />
                <StatCard
                  label="Bounce"
                  value={percent(totals?.bounce_rate)}
                  caption="left after one page"
                  loading={loading}
                />
              </m.div>
            )}

            {/* The column, the bar and the figures above stay put; only the
                section's own work crosses over, so moving between sections
                reads as one screen changing rather than the console being
                rebuilt. */}
            <PageTransition
              routeKey={location.pathname}
              onArrive={arriveInSection}
              className="console-section"
            >
              <Outlet context={context} />
            </PageTransition>
          </div>
        </div>
      </m.div>

      {publicOnly ? null : (
        <ProjectChecklist project={project} acting={projectFeed.acting} onTick={projectFeed.tick} />
      )}

      <ConsoleSearch
        open={searching}
        onClose={() => setSearching(false)}
        sections={sections}
        sites={publicOnly ? [] : knownSites}
        siteIds={siteIds}
        onPickSite={pickSite}
        onToggleSite={toggleSite}
      />

      <ShortcutSheet open={shortcuts.sheetOpen} onClose={shortcuts.closeSheet} />
    </ConsoleShell>
  )
}
