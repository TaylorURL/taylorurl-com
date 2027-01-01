import { ChevronsLeft, Lock } from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'
import { retryable } from '@services/loading/RetryImageService'
import { GROUPS, GROUP_LABELS } from '../../../../constants/console/ConsoleSectionConstants'
import { sectionHref } from '../../../../utils/console/ConsoleSectionUtility'
import { ConsoleAccount } from './ConsoleAccount'

// A locked section still links, through sign-in and back, so the signed-out console
// has the same menu as the signed-in one.

function Item({ section, collapsed }) {
  const { locked, mark: Mark } = section
  return (
    <NavLink
      to={locked ? '/login' : sectionHref(section)}
      state={locked ? { from: sectionHref(section) } : undefined}
      end={!section.path}
      title={
        collapsed
          ? section.label
          : locked
            ? `${section.description} Sign in to open it.`
            : section.description
      }
      className="console-nav-item"
      data-locked={locked ? 'true' : undefined}
      data-collapsed={collapsed ? 'true' : undefined}
    >
      <span className="console-nav-mark" aria-hidden="true">
        {Mark ? <Mark className="h-4 w-4" /> : null}
      </span>
      {!collapsed && <span className="console-nav-label truncate">{section.label}</span>}
      {!collapsed && locked && (
        <Lock aria-hidden="true" className="ml-auto h-3 w-3 flex-shrink-0" strokeWidth={2} />
      )}
      {locked && <span className="sr-only">needs an account</span>}
    </NavLink>
  )
}

// `collapsed` is held by the frame because the grid beside it changes width in the same frame.
export function ConsoleSidebar({
  sections,
  collapsed,
  onToggle,
  email,
  role,
  sites,
  siteIds,
  scopeLabel,
  onPickSite,
  onToggleSite,
  onSignOut,
  canPreview,
  preview,
  onPreview,
}) {
  return (
    <nav
      id="console-sections"
      aria-label="Console sections"
      className="console-sidebar"
      data-collapsed={collapsed}
    >
      {/* Same height as the bar beside it so the rule under both runs unbroken. */}
      <div className="console-sidebar-head">
        <Link to="/" className="console-brand" title="TaylorURL">
          {/* Collapsed, it drops to the leading glyph instead of shrinking the wordmark.
              Retryable, so one dropped request does not leave a hole until reload. */}
          <img
            key={collapsed ? 'glyph' : 'wordmark'}
            src={collapsed ? '/images/taylorurl-mark.png' : '/images/taylorurl-wordmark.png'}
            alt="TaylorURL"
            width={collapsed ? 300 : 874}
            height={collapsed ? 300 : 262}
            className={collapsed ? 'console-brand-glyph' : 'console-brand-logo'}
            draggable={false}
            {...retryable()}
          />
          {!collapsed && (
            <>
              <span className="console-brand-rule" aria-hidden="true" />
              <span className="console-brand-word">Console</span>
            </>
          )}
        </Link>
      </div>

      <div className="console-sidebar-scroll">
        {GROUPS.map(group => {
          const rows = sections.filter(section => section.group === group)
          if (!rows.length) return null
          return (
            <div key={group} className="console-nav-group">
              {!collapsed && (
                <p className="console-nav-group-head">{GROUP_LABELS[group] || group}</p>
              )}
              <ul>
                {rows.map(section => (
                  <li key={section.id}>
                    <Item section={section} collapsed={collapsed} />
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </div>

      {/* The width control sits here because the collapsed rail is too narrow for it beside the brand. */}
      <div className="console-sidebar-foot" data-empty={email ? undefined : 'true'}>
        <ConsoleAccount
          email={email}
          role={role}
          collapsed={collapsed}
          sites={sites}
          siteIds={siteIds}
          scopeLabel={scopeLabel}
          onPickSite={onPickSite}
          onToggleSite={onToggleSite}
          onSignOut={onSignOut}
          canPreview={canPreview}
          preview={preview}
          onPreview={onPreview}
        />
        <button
          type="button"
          onClick={onToggle}
          className="console-foot-button console-collapse"
          aria-label={collapsed ? 'Widen the Menu' : 'Narrow the Menu'}
          title={collapsed ? 'Widen the Menu' : 'Narrow the Menu'}
        >
          <ChevronsLeft className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          {!collapsed && <span>Narrow</span>}
        </button>
      </div>
    </nav>
  )
}
