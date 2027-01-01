import { Link, useLocation } from 'react-router-dom'
import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, ChevronDown, Phone } from 'lucide-react'
import {
  COMPANY_PHONE,
  COMPANY_PHONE_HREF,
  FOOTER_COLUMNS,
  HEADER_LINKS,
  START_LINK,
} from '@constants/navigation/NavigationConstants'
import { HAS_ACCOUNTS } from '@constants/routes/RouteConstants'
import { Logo } from '@components/kit/Logo'
import { ActionLink } from '@components/site/ActionLink'
import { NavSearchEntry } from './NavSearchEntry'
import { useSearchShortcut } from '@hooks/chrome/useSearchShortcut'
import { useToast } from '@hooks/chrome/useToast'
import { useSessionGlimpse } from '@hooks/sessions/useSessionGlimpse'
import { useScrollLock } from '@hooks/scroll/useScrollLock'
import '@look'
import QuietBoundary from '../app-shell/QuietBoundary'
import { claimCaught } from '@utils/errors/CaughtErrorUtility'
import { lazyWithRetry } from '@services/loading/LazyWithRetryService'
import { IS_SECOND_SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'

const loadSiteSearch = () => import('./SiteSearch')

// One rebuild, spent on the next press; after that the notice says to reload.
const SEARCH_RENEWALS = 1

// A link whose name matches a footer column opens that column as its dropdown.
const MENUS = IS_SECOND_SITE ? { Services: 'Services' } : {}
// Listed in the phone menu only; on a wide screen they are in the footer.
const EXTRA_LINKS = IS_SECOND_SITE
  ? []
  : [
      { to: '/tools', label: 'Free Tools' },
      { to: '/blog', label: 'Blog' },
      { to: '/faq', label: 'Questions' },
      { to: '/contact', label: 'Contact' },
    ]
const NAV_ITEMS = HEADER_LINKS.map(link => ({
  ...link,
  items: MENUS[link.label]
    ? (FOOTER_COLUMNS.find(column => column.head === MENUS[link.label])?.items ?? null)
    : null,
}))

// Milliseconds. Keeps a menu open when the pointer slips off the panel on its way down.
const CLOSE_AFTER = 200

/** One dropdown. */
function NavDropdown({ item, open, onOpen, onLeave, onClose, active, isActive }) {
  const panelId = `nav-menu-${item.label.toLowerCase().replace(/\s+/g, '-')}`
  const pressedBy = useRef('')
  return (
    <div
      className={open ? 'tu-drop is-open' : 'tu-drop'}
      onPointerEnter={event => event.pointerType === 'mouse' && onOpen()}
      onPointerLeave={event => event.pointerType === 'mouse' && onLeave()}
      onBlur={event => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) onClose()
      }}
    >
      <button
        type="button"
        className="tu-link"
        aria-expanded={open}
        aria-controls={panelId}
        aria-current={active ? 'page' : undefined}
        // A mouse already opened it by hovering, so a click only keeps it open.
        // Touch and keyboard toggle it.
        onPointerDown={event => {
          pressedBy.current = event.pointerType
        }}
        onKeyDown={() => {
          pressedBy.current = 'keyboard'
        }}
        onClick={() => {
          if (pressedBy.current === 'mouse') onOpen()
          else if (open) onClose()
          else onOpen()
          pressedBy.current = ''
        }}
      >
        {item.label}
        <ChevronDown className="tu-chev" strokeWidth={1.8} aria-hidden="true" />
      </button>
      <div id={panelId} className="tu-panel" role="group" aria-label={item.label}>
        <ul>
          {item.items.map(sub => (
            <li key={sub.to}>
              <Link
                to={sub.to}
                tabIndex={open ? undefined : -1}
                aria-current={isActive(sub.to, true) ? 'page' : undefined}
                onClick={onClose}
              >
                {sub.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

/** The site bar. On a narrow screen it folds into a menu button. */
export default function Navigation() {
  const location = useLocation()
  const { signedIn } = useSessionGlimpse()
  const [menuOpen, setMenuOpen] = useState(false)
  const [dropdown, setDropdown] = useState(null)
  const [sheetGroup, setSheetGroup] = useState(null)
  const [searchOpen, setSearchOpen] = useState(false)
  // `lazy` remembers a failed load forever, so a retry needs a fresh lazy copy.
  const [searchAttempt, setSearchAttempt] = useState(0)
  const searchCause = useRef(null)
  const searchSpent = useRef(0)
  const searchBuilt = useRef({ attempt: -1, Component: null })
  if (searchBuilt.current.attempt !== searchAttempt) {
    searchBuilt.current = {
      attempt: searchAttempt,
      Component: lazyWithRetry(loadSiteSearch, { after: searchCause.current }),
    }
  }
  const SiteSearch = searchBuilt.current.Component
  const toggleRef = useRef(null)
  const toast = useToast()
  const [barRaised, setBarRaised] = useState(false)
  useEffect(() => {
    const onScroll = () => setBarRaised(window.scrollY > 4)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // One timer for every dropdown, so moving from one trigger to the next
  // cancels the first one's close and the next one opens at once.
  const closing = useRef(0)
  const openMenu = label => {
    window.clearTimeout(closing.current)
    setDropdown(label)
  }
  const leaveMenu = label => {
    window.clearTimeout(closing.current)
    closing.current = window.setTimeout(
      () => setDropdown(current => (current === label ? null : current)),
      CLOSE_AFTER
    )
  }
  const closeMenu = label => {
    window.clearTimeout(closing.current)
    setDropdown(current => (current === label ? null : current))
  }
  useEffect(() => () => window.clearTimeout(closing.current), [])

  // A press anywhere off the bar closes an open dropdown. Safari never focuses
  // a button it is clicked on, so a blur would never come to close it.
  const barRef = useRef(null)
  useEffect(() => {
    if (!dropdown) return undefined
    const onDown = event => {
      if (!barRef.current?.contains(event.target)) setDropdown(null)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [dropdown])

  const openSearch = () => {
    setMenuOpen(false)
    setDropdown(null)
    setSearchOpen(true)
  }
  useSearchShortcut(openSearch)

  // A search chunk that fails closes the panel: the first time it offers a retry, then says to reload.
  const reportSearchUnavailable = useCallback(
    error => {
      claimCaught(error)
      searchCause.current = error
      setSearchOpen(false)
      if (searchSpent.current < SEARCH_RENEWALS) {
        searchSpent.current += 1
        setSearchAttempt(used => used + 1)
        toast('Search didn’t open. Press it again.', 'error')
        return
      }
      console.error(error)
      toast('Search needs a fresh copy of this page. Reload to open it.', 'error')
    },
    [toast]
  )

  useEffect(() => {
    setMenuOpen(false)
    setDropdown(null)
    setSheetGroup(null)
    setSearchOpen(false)
  }, [location.pathname])

  useEffect(() => {
    if (!menuOpen) setSheetGroup(null)
  }, [menuOpen])

  useScrollLock(menuOpen)

  useEffect(() => {
    if (!menuOpen && !dropdown) return undefined
    const onKey = event => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      if (dropdown) {
        const open = barRef.current?.querySelector('.tu-drop.is-open')
        if (open?.contains(document.activeElement)) open.querySelector('button').focus()
        setDropdown(null)
        return
      }
      if (sheetGroup) {
        setSheetGroup(null)
        return
      }
      setMenuOpen(false)
      toggleRef.current?.focus()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [menuOpen, dropdown, sheetGroup])

  const isActive = (to, exact = false) =>
    to === '/' || exact ? location.pathname === to : location.pathname.startsWith(to)
  const groupActive = item =>
    isActive(item.to) || (item.items ?? []).some(sub => isActive(sub.to, true))
  const account = HAS_ACCOUNTS
    ? signedIn
      ? { to: '/console', label: 'Console' }
      : { to: '/login', label: 'Sign In' }
    : null
  const group = sheetGroup ? NAV_ITEMS.find(item => item.label === sheetGroup) : null

  return (
    <>
      <header className={`tu tu-header ${barRaised || menuOpen ? 'is-raised' : ''}`.trim()}>
        <nav ref={barRef} aria-label="Primary" className="tu-bar">
          <div className="tu-bar-start">
            <button
              ref={toggleRef}
              type="button"
              className="tu-burger"
              onClick={() => setMenuOpen(open => !open)}
              aria-label={menuOpen ? 'Close the Menu' : 'Open the Menu'}
              aria-expanded={menuOpen}
              aria-controls={menuOpen ? 'site-menu' : undefined}
            >
              <span aria-hidden="true" />
              <span aria-hidden="true" />
            </button>
            <Link to="/" aria-label="Home">
              <Logo />
            </Link>
          </div>

          <ul className="tu-links">
            {NAV_ITEMS.map(item => (
              <li key={item.to}>
                {item.items ? (
                  <NavDropdown
                    item={item}
                    open={dropdown === item.label}
                    onOpen={() => openMenu(item.label)}
                    onLeave={() => leaveMenu(item.label)}
                    onClose={() => closeMenu(item.label)}
                    active={groupActive(item)}
                    isActive={isActive}
                  />
                ) : (
                  <Link
                    to={item.to}
                    className="tu-link"
                    aria-current={isActive(item.to) ? 'page' : undefined}
                  >
                    {item.label}
                  </Link>
                )}
              </li>
            ))}
          </ul>

          <div className="tu-bar-end">
            {IS_SECOND_SITE && (
              <NavSearchEntry
                className="tu-icon"
                labelClass="sr-only"
                markClass="h-[19px] w-[19px]"
                onOpen={openSearch}
              />
            )}
            <a
              href={COMPANY_PHONE_HREF}
              className="tu-bar-call"
              aria-label={`Call ${COMPANY_PHONE}`}
            >
              <Phone className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
              <span>{COMPANY_PHONE}</span>
            </a>
            {signedIn && account && (
              <ActionLink to={account.to} kind="text">
                {account.label}
              </ActionLink>
            )}
            <ActionLink to={START_LINK.to}>{START_LINK.label}</ActionLink>
          </div>
        </nav>

        {menuOpen && (
          <div id="site-menu" className="tu-sheet">
            {group ? (
              <div key={group.label}>
                <button
                  type="button"
                  className="tu-sheet-row is-back"
                  onClick={() => setSheetGroup(null)}
                >
                  <ArrowLeft className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
                  {group.label}
                </button>
                <ul>
                  {group.items.map(sub => (
                    <li key={sub.to}>
                      <Link
                        to={sub.to}
                        className="tu-sheet-sub"
                        aria-current={isActive(sub.to, true) ? 'page' : undefined}
                      >
                        {sub.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <ul key="top">
                <li>
                  <Link
                    to="/"
                    className="tu-sheet-row"
                    aria-current={isActive('/', true) ? 'page' : undefined}
                  >
                    Home
                  </Link>
                </li>
                {NAV_ITEMS.map(item => (
                  <li key={item.to}>
                    {item.items ? (
                      <button
                        type="button"
                        className="tu-sheet-row"
                        aria-current={groupActive(item) ? 'page' : undefined}
                        onClick={() => setSheetGroup(item.label)}
                      >
                        {item.label}
                        <ArrowRight className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
                      </button>
                    ) : (
                      <Link
                        to={item.to}
                        className="tu-sheet-row"
                        aria-current={isActive(item.to) ? 'page' : undefined}
                      >
                        {item.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {EXTRA_LINKS.length > 0 && !group && (
              <ul className="tu-sheet-more">
                {EXTRA_LINKS.map(link => (
                  <li key={link.to}>
                    <Link to={link.to} aria-current={isActive(link.to) ? 'page' : undefined}>
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <div className="tu-sheet-foot tu-on-pale">
              <NavSearchEntry
                className="tu-sheet-search"
                labelClass=""
                markClass="h-5 w-5"
                onOpen={openSearch}
              />
              <ActionLink to={START_LINK.to}>{START_LINK.label}</ActionLink>
              <div className="tu-acts">
                <ActionLink href={COMPANY_PHONE_HREF} kind="text">
                  {COMPANY_PHONE}
                </ActionLink>
                {account && (
                  <ActionLink to={account.to} kind="text">
                    {account.label}
                  </ActionLink>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Its own boundary, so a failed chunk fails here and not at the route boundary, which reloads the page. */}
      {searchOpen && (
        <QuietBoundary key={searchAttempt} onFail={reportSearchUnavailable}>
          <Suspense fallback={null}>
            <SiteSearch onClose={() => setSearchOpen(false)} />
          </Suspense>
        </QuietBoundary>
      )}
    </>
  )
}
