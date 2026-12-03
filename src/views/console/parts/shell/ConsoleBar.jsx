import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, ChevronDown, LogIn, Menu, X } from 'lucide-react'
import { useDismiss } from '@hooks/chrome/useDismiss'
import { ConsoleScope } from './ConsoleScope'
import { GROUP_LABELS } from '../../../../constants/console/ConsoleSectionConstants'

const WINDOWS = [
  { days: 1, label: '24h', spoken: 'Last 24 hours' },
  { days: 7, label: '7d', spoken: 'Last 7 days' },
  { days: 30, label: '30d', spoken: 'Last 30 days' },
  { days: 90, label: '90d', spoken: 'Last 90 days' },
]

// Below the width for four buttons the same choices sit behind one, so a phone can still change the period.
// Both shapes render and CSS picks one, so server and browser output match.
function WindowPicker({ days, onPick }) {
  const [open, setOpen] = useState(false)
  const holder = useRef(null)
  const here = WINDOWS.find(option => option.days === days) || WINDOWS[1]

  useDismiss(open, holder, '.console-window-mini', () => setOpen(false))

  const pick = next => {
    onPick(next)
    setOpen(false)
  }

  return (
    <div className="console-window" ref={holder}>
      <div className="console-segmented console-window-wide" role="group" aria-label="Window">
        {WINDOWS.map(option => (
          <button
            key={option.days}
            type="button"
            onClick={() => onPick(option.days)}
            aria-pressed={days === option.days}
            aria-label={option.spoken}
          >
            {option.label}
          </button>
        ))}
      </div>

      <button
        type="button"
        className="console-window-mini"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Window: ${here.spoken}. Change it.`}
        onClick={() => setOpen(shut => !shut)}
      >
        <span>{here.label}</span>
        <ChevronDown className="console-scope-chevron" strokeWidth={2} aria-hidden="true" />
      </button>

      {open && (
        <div className="console-menu" role="menu" aria-label="Window">
          {WINDOWS.map(option => (
            <button
              key={option.days}
              type="button"
              role="menuitemradio"
              aria-checked={days === option.days}
              className="console-menu-row"
              onClick={() => pick(option.days)}
            >
              <span>{option.spoken}</span>
              {days === option.days && (
                <Check className="console-menu-check" strokeWidth={2.25} aria-hidden="true" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * @param {object} props
 * @param {string} props.title - the section's name, as the heading
 * @param {string} [props.group] - the part of the menu it sits in, as the crumb
 * @param {boolean} props.drawer - whether the phone's menu is open
 * @param {() => void} props.onDrawer
 * @param {boolean} props.chooseScope - whether the scope is a choice on this section
 * @param {string} props.scopeLine - what to say when it is not
 * @param {boolean} props.traffic - whether this section reads the traffic feeds
 * @param {boolean} props.publicOnly - a reader with no session
 */
export function ConsoleBar({
  title,
  group,
  drawer,
  onDrawer,
  sites,
  siteIds,
  scopeLabel,
  onPickSite,
  onToggleSite,
  chooseScope,
  scopeLine,
  days,
  onPickWindow,
  traffic,
  publicOnly,
  reading,
  signInTo,
}) {
  // No crumb when the group repeats the section name ("Traffic / Traffic").
  const named = GROUP_LABELS[group] || group
  const crumb = named && named !== title ? named : null

  return (
    <header className="console-topbar" data-reading={reading ? 'true' : 'false'}>
      <div className="console-topbar-inner">
        <div className="console-context">
          <button
            type="button"
            className="console-drawer-toggle"
            aria-label={drawer ? 'Close the Menu' : 'Open the Menu'}
            aria-expanded={drawer}
            aria-controls="console-sections"
            onClick={onDrawer}
          >
            {drawer ? (
              <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>

          {/* The crumb is the only location cue once the rail is collapsed, which persists across reloads. */}
          <div className="console-title">
            {crumb && (
              <span className="console-crumb" aria-hidden="true">
                {crumb}
                <span className="console-crumb-mark">/</span>
              </span>
            )}
            <h1>{title}</h1>
          </div>

          <span className="console-bar-sep" aria-hidden="true" />

          {/* Wrapped so a phone moves the pair to its own line together; wider, the wrapper is display: contents. */}
          <div className="console-narrowers">
            {chooseScope ? (
              <ConsoleScope
                sites={sites}
                siteIds={siteIds}
                label={scopeLabel}
                onPickSite={onPickSite}
                onToggleSite={onToggleSite}
              />
            ) : (
              <p className="console-scope-plain">{scopeLine}</p>
            )}

            {!publicOnly && traffic && <WindowPicker days={days} onPick={onPickWindow} />}
          </div>
        </div>

        {publicOnly && (
          <div className="console-tools">
            <Link to="/login" state={{ from: signInTo }} className="console-signin">
              <LogIn className="h-4 w-4 flex-shrink-0" strokeWidth={2} aria-hidden="true" />
              <span>Sign In</span>
            </Link>
          </div>
        )}
      </div>
    </header>
  )
}
