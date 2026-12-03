import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, Search } from 'lucide-react'
import { useDismiss } from '@hooks/chrome/useDismiss'
import { SiteIcon } from '../../../../components/console/SiteIcon'

// Below this many sites the whole list fits on screen, so no filter field.
const FILTER_FROM = 12

// A row click replaces the scope; its checkbox adds to it and keeps the panel open for comparing.
// An account with one site gets no chooser.
export function ConsoleScope({ sites, siteIds, label, onPickSite, onToggleSite }) {
  const [open, setOpen] = useState(false)
  const [filter, setFilter] = useState('')
  const holder = useRef(null)

  const held = siteIds || []
  const scoped = held.length === 1 ? sites.find(site => site.site_id === held[0]) : null
  const everything = !held.length
  const filtering = sites.length >= FILTER_FROM
  const needle = filter.trim().toLowerCase()
  const shown = useMemo(
    () => (needle ? sites.filter(site => site.name.toLowerCase().includes(needle)) : sites),
    [needle, sites]
  )

  useDismiss(open, holder, '.console-scope-button', () => setOpen(false))

  useEffect(() => {
    if (!open) setFilter('')
  }, [open])

  // Arrow keys move between rows, or the list is reachable only by tabbing through every site.
  const walk = event => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    const rows = Array.from(holder.current?.querySelectorAll('.console-scope-row') || [])
    if (!rows.length) return
    event.preventDefault()
    const at = rows.indexOf(document.activeElement)
    const step = event.key === 'ArrowDown' ? 1 : -1
    rows[(at + step + rows.length) % rows.length]?.focus()
  }

  const pick = next => {
    onPickSite(next)
    setOpen(false)
  }

  // Ticking adds to the scope, so the panel stays open.
  const toggle = (event, id) => {
    event.stopPropagation()
    onToggleSite(id)
  }

  if (sites.length < 2) return <p className="console-scope-plain">{label}</p>

  return (
    <div className="console-scope" ref={holder} onKeyDown={walk}>
      <button
        type="button"
        className="console-scope-button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Scope: ${label}. Change it.`}
        onClick={() => setOpen(shut => !shut)}
      >
        {scoped ? (
          <SiteIcon host={scoped.name} name={scoped.name} />
        ) : (
          <span className="console-site-icon console-site-icon-all" aria-hidden="true" />
        )}
        <span className="truncate">{label}</span>
        <ChevronDown className="console-scope-chevron" strokeWidth={2} aria-hidden="true" />
      </button>

      {open && (
        <div className="console-scope-panel" role="menu" aria-label="Scope">
          {filtering && (
            <div className="console-scope-filter">
              <Search className="h-3.5 w-3.5 flex-shrink-0" strokeWidth={2} aria-hidden="true" />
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

          <div className="console-scope-list">
            {!needle && (
              <button
                type="button"
                role="menuitemradio"
                aria-checked={everything}
                className="console-scope-row"
                onClick={() => pick(null)}
              >
                <span className="console-site-icon console-site-icon-all" aria-hidden="true" />
                <span>All Sites</span>
                <span className="console-scope-note">{sites.length} tracked</span>
                {everything && (
                  <Check className="console-account-check" strokeWidth={2.25} aria-hidden="true" />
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
                  className="console-scope-row"
                  onClick={() => pick(site.site_id)}
                >
                  {/* The box adds this site to the scope; the row replaces the scope with it. */}
                  <span
                    role="checkbox"
                    tabIndex={-1}
                    aria-checked={on}
                    aria-label={
                      on ? `Take ${site.name} out of the scope` : `Add ${site.name} to the scope`
                    }
                    className="console-scope-box"
                    data-on={on}
                    onClick={event => toggle(event, site.site_id)}
                  >
                    {on && <Check strokeWidth={3} aria-hidden="true" />}
                  </span>
                  <SiteIcon host={site.name} name={site.name} />
                  <span className="truncate">{site.name}</span>
                  {site.live > 0 && (
                    <span className="console-scope-note is-live">{site.live} on</span>
                  )}
                </button>
              )
            })}
            {needle && !shown.length && <p className="console-scope-none">No site matches that.</p>}
          </div>
        </div>
      )}
    </div>
  )
}
