import { useEffect, useRef, useState } from 'react'
import { Check, ChevronsUpDown, Eye, LogOut, Search, Settings } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useDismiss } from '@hooks/chrome/useDismiss'
import { SiteIcon } from '../../../../components/console/SiteIcon'

// The site list scrolls inside its own block so sign-out stays reachable on long accounts.
// The admin preview row hides itself during preview so the panel matches a client's exactly.

// Past this many sites a filter field appears.
const FILTER_FROM = 12

function initialOf(email) {
  return String(email ?? '?')
    .trim()
    .charAt(0)
    .toUpperCase()
}

export function ConsoleAccount({
  email,
  role,
  collapsed,
  canPreview,
  preview,
  onPreview,
  sites = [],
  siteIds,
  scopeLabel,
  onPickSite,
  onToggleSite,
  onSignOut,
}) {
  const [open, setOpen] = useState(false)
  const [filter, setFilter] = useState('')
  const holder = useRef(null)

  useDismiss(open, holder, '.console-account-button', () => setOpen(false))

  // Clear the filter on open, or rows come back missing for no visible reason.
  useEffect(() => {
    if (!open) setFilter('')
  }, [open])

  if (!email) return null

  const held = siteIds || []
  const scoped = held.length === 1 ? sites.find(site => site.site_id === held[0]) : null
  const label = scopeLabel || (scoped ? scoped.name : 'All Sites')
  const filtering = sites.length >= FILTER_FROM
  const needle = filter.trim().toLowerCase()
  const shown = needle ? sites.filter(site => site.name.toLowerCase().includes(needle)) : sites

  const pick = nextId => {
    onPickSite?.(nextId)
    setOpen(false)
  }

  return (
    <div className="console-account-holder" ref={holder} data-collapsed={collapsed || undefined}>
      <button
        type="button"
        className="console-account-button"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={collapsed ? `Account, scoped to ${label}` : undefined}
        title={collapsed ? label : undefined}
        onClick={() => setOpen(is => !is)}
      >
        <span className="console-account-tile" aria-hidden="true">
          {initialOf(email)}
        </span>
        {!collapsed && (
          <span className="console-account-who">
            <span className="console-account-name">TaylorURL</span>
            <span className="console-account-role">{label}</span>
          </span>
        )}
        {!collapsed && (
          <ChevronsUpDown
            className="console-account-chevron"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        )}
      </button>

      {open && (
        <div className="console-account-panel" role="menu">
          <div className="console-account-card">
            <span className="console-account-tile console-account-tile-lg" aria-hidden="true">
              {initialOf(email)}
            </span>
            <span className="console-account-who">
              <span className="console-account-card-name">TaylorURL</span>
              <span className="console-account-card-role">{email}</span>
            </span>
            <span className="console-account-badge">{role === 'admin' ? 'Admin' : 'Client'}</span>
          </div>

          <div className="console-account-rows">
            <Link
              to="/console/settings"
              role="menuitem"
              className="console-account-row"
              onClick={() => setOpen(false)}
            >
              <Settings className="console-account-glyph" strokeWidth={1.75} aria-hidden="true" />
              <span>Settings</span>
            </Link>
            {/* Hidden while previewing so the panel matches a client's; the way out is the preview strip. */}
            {canPreview && !preview ? (
              <button
                type="button"
                role="menuitem"
                className="console-account-row"
                onClick={() => {
                  setOpen(false)
                  onPreview?.()
                }}
              >
                <Eye className="console-account-glyph" strokeWidth={1.75} aria-hidden="true" />
                <span>Preview as Client</span>
              </button>
            ) : null}
          </div>

          {sites.length > 0 && (
            <div className="console-account-rows console-account-switch">
              <p className="console-account-head" id="console-account-sites">
                Sites
              </p>

              {filtering && (
                <div className="console-account-filter">
                  <Search
                    className="h-3.5 w-3.5 flex-shrink-0"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={filter}
                    onChange={event => setFilter(event.target.value)}
                    placeholder="Filter sites"
                    aria-label="Filter sites"
                    autoComplete="off"
                  />
                </div>
              )}

              <div
                className="console-account-list"
                role="group"
                aria-labelledby="console-account-sites"
              >
                {!needle && (
                  <button
                    type="button"
                    role="menuitemradio"
                    aria-checked={!held.length}
                    className="console-account-row"
                    onClick={() => pick(null)}
                  >
                    <span className="console-site-icon console-site-icon-all" aria-hidden="true" />
                    <span>All Sites</span>
                    {!held.length && (
                      <Check
                        className="console-account-check"
                        strokeWidth={2.25}
                        aria-hidden="true"
                      />
                    )}
                  </button>
                )}
                {shown.map(site => {
                  const on = held.includes(site.site_id)
                  return (
                    <button
                      key={site.site_id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={on}
                      className="console-account-row"
                      onClick={() => pick(site.site_id)}
                    >
                      {/* The box adds this site to the scope; the row replaces the scope with it. */}
                      <span
                        role="checkbox"
                        tabIndex={-1}
                        aria-checked={on}
                        aria-label={
                          on
                            ? `Take ${site.name} out of the scope`
                            : `Add ${site.name} to the scope`
                        }
                        className="console-scope-box"
                        data-on={on}
                        onClick={event => {
                          event.stopPropagation()
                          onToggleSite?.(site.site_id)
                        }}
                      >
                        {on && <Check strokeWidth={3} aria-hidden="true" />}
                      </span>
                      <SiteIcon host={site.name} name={site.name} />
                      <span className="truncate">{site.name}</span>
                    </button>
                  )
                })}
                {needle && !shown.length && (
                  <p className="console-account-none">No site matches that.</p>
                )}
              </div>
            </div>
          )}

          <div className="console-account-rows">
            <button
              type="button"
              role="menuitem"
              className="console-account-row console-account-leave"
              onClick={() => {
                setOpen(false)
                onSignOut()
              }}
            >
              <LogOut className="console-account-glyph" strokeWidth={1.75} aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
