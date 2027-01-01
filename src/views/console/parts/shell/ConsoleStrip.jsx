import { Fragment, useEffect, useRef } from 'react'
import { Lock } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { GROUPS } from '../../../../constants/console/ConsoleSectionConstants'
import { sectionHref } from '../../../../utils/console/ConsoleSectionUtility'

// Section row for widths where the sidebar is a drawer. Lists every section the sidebar does,
// locked ones included, so a phone can reach the same sections both ways.
export function ConsoleStrip({ sections }) {
  const holder = useRef(null)

  // Scroll the open section into view once on arrival, sideways only, so it never fights a moving thumb.
  useEffect(() => {
    const open = holder.current?.querySelector('[aria-current="page"]')
    open?.scrollIntoView({ block: 'nearest', inline: 'center' })
  }, [sections])

  const groups = GROUPS.map(group => sections.filter(section => section.group === group)).filter(
    rows => rows.length
  )
  if (!groups.length) return null

  return (
    <nav className="console-strip" aria-label="Console sections" ref={holder}>
      {groups.map((rows, at) => (
        <Fragment key={rows[0].group}>
          {at > 0 && <span className="console-strip-rule" aria-hidden="true" />}
          {rows.map(section => (
            <NavLink
              key={section.id}
              to={section.locked ? '/login' : sectionHref(section)}
              state={section.locked ? { from: sectionHref(section) } : undefined}
              end={!section.path}
              data-locked={section.locked ? 'true' : undefined}
              title={section.description}
            >
              {section.label}
              {section.locked && <Lock aria-hidden="true" strokeWidth={2} />}
              {section.locked && <span className="sr-only">needs an account</span>}
            </NavLink>
          ))}
        </Fragment>
      ))}
    </nav>
  )
}
