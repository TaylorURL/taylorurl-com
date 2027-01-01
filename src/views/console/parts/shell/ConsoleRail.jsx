import { useRef, useState } from 'react'
import { CircleUserRound, Eye, Lock, LogIn, LogOut, Menu, Settings } from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'
import { retryable } from '@services/loading/RetryImageService'
import { useDismiss } from '@hooks/chrome/useDismiss'
import { Avatar } from '../../../../components/console/Avatar'
import { Badge } from '../../../../components/console/Badge'
import { sectionHref } from '../../../../utils/console/ConsoleSectionUtility'

// Past this many sections a phone's bar holds the main ones and folds the rest into the menu.
const BAR_HOLDS = 4

const ROLES = { admin: 'Admin', staff: 'Staff' }

// A locked section still links, through sign-in and back, so the signed-out console
// has the same menu as the signed-in one.
function linkOf(section) {
  const href = sectionHref(section)
  return section.locked ? { to: '/login', state: { from: href } } : { to: href }
}

function Count({ value }) {
  if (!value) return null
  return (
    <span className="console-nav-count">
      {value > 99 ? '99+' : value}
      <span className="sr-only"> waiting</span>
    </span>
  )
}

function Item({ section, count }) {
  const { locked, mark: Mark } = section
  return (
    <NavLink
      {...linkOf(section)}
      end={!section.path}
      title={locked ? `${section.description} Sign in to open it.` : section.description}
      className="console-nav-item"
    >
      <Mark strokeWidth={2.1} aria-hidden="true" />
      <span>{section.label}</span>
      <Count value={count} />
      {locked && (
        <span className="console-nav-lock">
          <Lock strokeWidth={2.4} aria-hidden="true" />
          <span className="sr-only">needs an account</span>
        </span>
      )}
    </NavLink>
  )
}

function AccountSheet({
  email,
  role,
  folded,
  counts,
  canPreview,
  preview,
  onPreview,
  onSignOut,
  onClose,
}) {
  return (
    <div className="console-sheet" id="console-account">
      <div className="console-sheet-who">
        <Avatar name={email} />
        <span>
          <b>Your Account</b>
          <small title={email}>{email}</small>
        </span>
        <Badge tone="accent">{ROLES[role] || 'Client'}</Badge>
      </div>

      {folded.map(section => (
        <Link
          key={section.id}
          {...linkOf(section)}
          className="console-sheet-row console-sheet-more"
          onClick={onClose}
        >
          <section.mark strokeWidth={2.1} aria-hidden="true" />
          <span>{section.label}</span>
          <Count value={counts[section.id]} />
        </Link>
      ))}

      <Link to="/console/settings" className="console-sheet-row" onClick={onClose}>
        <Settings strokeWidth={2.1} aria-hidden="true" />
        <span>Settings</span>
      </Link>
      {/* Hidden while previewing so the sheet matches a client's; the way out is the preview strip. */}
      {canPreview && !preview ? (
        <button
          type="button"
          className="console-sheet-row"
          onClick={() => {
            onClose()
            onPreview()
          }}
        >
          <Eye strokeWidth={2.1} aria-hidden="true" />
          <span>Preview as Client</span>
        </button>
      ) : null}
      <button
        type="button"
        className="console-sheet-row console-sheet-leave"
        onClick={() => {
          onClose()
          onSignOut()
        }}
      >
        <LogOut strokeWidth={2.1} aria-hidden="true" />
        <span>Sign Out</span>
      </button>
    </div>
  )
}

/** The sections, down the side of a wide screen and along the foot of a phone. */
export function ConsoleRail({ sections, counts, email, signInTo, ...account }) {
  const [open, setOpen] = useState(false)
  const holder = useRef(null)
  useDismiss(open, holder, '.console-you-button', () => setOpen(false))

  const folds = sections.length > BAR_HOLDS
  const folded = folds ? sections.filter(section => section.folded) : []
  const YouMark = folds ? Menu : CircleUserRound

  return (
    <nav aria-label="Console sections" className="console-rail">
      <Link to="/" className="console-brand" title="TaylorURL">
        {/* Retryable, so one dropped request does not leave a hole until reload. */}
        <img
          src="/images/taylorurl-mark.png"
          alt="TaylorURL"
          width="300"
          height="300"
          draggable={false}
          {...retryable()}
        />
      </Link>
      <ul className="console-rail-list">
        {sections.map(section => (
          <li key={section.id} data-folded={folded.includes(section) || undefined}>
            <Item section={section} count={counts[section.id]} />
          </li>
        ))}
      </ul>
      {email ? (
        <div className="console-you" ref={holder}>
          <button
            type="button"
            className="console-nav-item console-you-button"
            aria-expanded={open}
            aria-controls="console-account"
            onClick={() => setOpen(is => !is)}
          >
            <span className="hidden min-[800px]:block">
              <CircleUserRound strokeWidth={2.1} aria-hidden="true" />
            </span>
            <span className="min-[800px]:hidden">
              <YouMark strokeWidth={2.1} aria-hidden="true" />
            </span>
            <span>
              {folds ? (
                <>
                  <span className="hidden min-[800px]:inline">You</span>
                  <span className="min-[800px]:hidden">Menu</span>
                </>
              ) : (
                'You'
              )}
            </span>
          </button>
          {open && (
            <AccountSheet
              {...account}
              email={email}
              folded={folded}
              counts={counts}
              onClose={() => setOpen(false)}
            />
          )}
        </div>
      ) : (
        <div className="console-you">
          <Link to="/login" state={{ from: signInTo }} className="console-nav-item">
            <LogIn strokeWidth={2.1} aria-hidden="true" />
            <span>Sign In</span>
          </Link>
        </div>
      )}
    </nav>
  )
}
