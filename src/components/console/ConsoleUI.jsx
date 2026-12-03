import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { m } from 'framer-motion'
import { X } from 'lucide-react'
import { fadeInUp } from '@constants/animations/AnimationConstants'
import { SUPPORT_EMAIL } from '@constants/navigation/NavigationConstants'
import { faultMessage } from '@utils/errors/FaultUtility'
import { MONO_LABEL, ROW_HEIGHT } from '../../constants/console/ConsoleTokenConstants'

// Shared console building blocks. Sections use these instead of drawing their own borders.

/** A console card: a head with `title`, `aside`, `tools` and `note`, then the children. */
export function Panel({
  title,
  aside,
  tools,
  note,
  children,
  className = '',
  busy,
  loading,
  area,
  style,
}) {
  return (
    <m.section
      {...fadeInUp}
      aria-busy={busy || loading}
      className={`console-card ${className}`}
      style={area ? { '--area': area, ...style } : style}
    >
      <header className="console-card-head">
        <h2>{title}</h2>
        {/* While loading, the aside shows a placeholder so it never reads as an empty count.
            `tools` are controls and show from the first frame. */}
        {(loading || aside || tools) && (
          <div className="flex min-w-0 items-center gap-3">
            {loading ? (
              <p>
                <SkeletonBar className="w-16" />
              </p>
            ) : (
              aside && <p>{aside}</p>
            )}
            {tools}
          </div>
        )}
        {note && <p className="console-card-note">{note}</p>}
      </header>
      {children}
    </m.section>
  )
}

/** One pulsing placeholder bar, sized by `className` and `height`. */
export function SkeletonBar({ className = '', height = 'h-3' }) {
  return (
    <span
      aria-hidden="true"
      className={`block ${height} animate-pulse rounded-[var(--r-tiny)] bg-paper-soft/15 ${className}`}
    />
  )
}

/** Placeholder box held at the chart's `height` so nothing moves when data arrives. */
export function SkeletonBox({ height, className = '' }) {
  return (
    <div className={`px-5 py-4 ${className}`}>
      <span
        aria-hidden="true"
        className="block w-full animate-pulse rounded-[var(--r-tiny)] bg-paper-soft/15"
        style={{ height }}
      />
    </div>
  )
}

/** Placeholder rows shaped like a ranked list. */
export function SkeletonList({ rows = 5 }) {
  return (
    <ul className="flex flex-col gap-px p-2" aria-hidden="true">
      {Array.from({ length: rows }).map((_, row) => (
        <li key={row} className="flex items-center justify-between gap-3 px-3 py-1.5">
          <SkeletonBar className={row % 2 ? 'w-40' : 'w-28'} />
          <SkeletonBar className="w-10 flex-shrink-0" />
        </li>
      ))}
    </ul>
  )
}

// Portaled to the body because the console frame is isolated and its z-index cannot rise past
// outside chrome; `data-theme` goes along since the portal leaves the themed shell.
export function SidePanel({ open, title, aside, note, onClose, children, loading }) {
  const closer = useRef(null)

  // Depends on `open` only: adding onClose would send focus back to the opener on every re-render.
  useEffect(() => {
    if (!open) return undefined
    const opener = document.activeElement
    closer.current?.focus()
    return () => {
      if (opener instanceof HTMLElement) opener.focus()
    }
  }, [open])

  useEffect(() => {
    if (!open) return undefined
    const key = event => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [open, onClose])

  if (!open) return null

  return createPortal(
    <div
      data-theme="console"
      className="console-side"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={event => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="console-side-card">
        <header>
          <div className="grid min-w-0 gap-0.5">
            <h2>{title}</h2>
            {loading ? (
              <p>
                <SkeletonBar className="w-20" />
              </p>
            ) : (
              aside && <p>{aside}</p>
            )}
            {note && <p className="console-card-note">{note}</p>}
          </div>
          <button type="button" ref={closer} aria-label="Close" onClick={onClose}>
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </header>
        <div className="console-side-body">{children}</div>
      </div>
    </div>,
    document.body
  )
}

/** One figure card, for a flat row of equal figures (`Figures.jsx` promotes one instead). */
export function StatCard({ label, value, caption, tone = 'plain', pulse, loading }) {
  return (
    <div className="console-stat" data-tone={tone}>
      <p className="console-stat-label">
        {pulse && <span className="console-stat-dot" aria-hidden="true" />}
        {label}
      </p>
      {/* Keyed on the state so the figure animates in as a new element. */}
      <p className="console-stat-value" key={loading ? 'waiting' : 'landed'}>
        {loading ? <span aria-hidden="true" className="console-stat-skeleton" /> : value}
      </p>
      <p className="console-stat-caption">{caption}</p>
    </div>
  )
}

/**
 * Placeholder table rows. `cols` is a count, or a list of cell classes for tables that hide
 * columns as the page narrows, so the placeholder matches the visible columns.
 */
export function SkeletonRows({ cols, rows, height = ROW_HEIGHT.plain, lastHeight = height }) {
  const cells = Array.isArray(cols) ? cols : Array.from({ length: cols }, () => 'px-5')
  return Array.from({ length: rows }).map((_, row) => (
    <tr
      key={row}
      className="border-hair-paper border-t"
      style={{ height: row === rows - 1 ? lastHeight : height }}
      aria-hidden="true"
    >
      {cells.map((cell, at) => (
        <td key={at} className={cell}>
          <span
            aria-hidden="true"
            className="block h-3 w-full max-w-[9rem] animate-pulse rounded-[var(--r-tiny)] bg-paper-soft/15"
          />
        </td>
      ))}
    </tr>
  ))
}

/** The single row an empty table shows. `cols` takes the same count or list as SkeletonRows. */
export function EmptyRow({ cols, children }) {
  return (
    <tr className="border-hair-paper border-t">
      <td
        colSpan={Array.isArray(cols) ? cols.length : cols}
        className="px-5 py-10 text-center text-[13px] text-paper-soft"
      >
        {children}
      </td>
    </tr>
  )
}

/** A share bar behind a table figure, so a column of numbers reads as a ranking. */
export function ShareBar({ value, peak }) {
  return (
    <span
      aria-hidden="true"
      className="mt-2 block h-1 rounded-[var(--r-tiny)] bg-[color:var(--paper-hairline)]"
    >
      <span
        className="block h-full rounded-[var(--r-tiny)] bg-accent transition-[width] duration-150 ease-out-soft"
        style={{ width: `${peak ? Math.max(2, (value / peak) * 100) : 0}%` }}
      />
    </span>
  )
}

/**
 * A ranked list where each row's background fills to its share of the top value.
 * `dense` tightens the rows; `expected` is the placeholder row count while loading.
 */
export function RankedList({
  rows,
  nameOf,
  valueOf,
  formatValue,
  empty,
  loading,
  expected = 5,
  dense,
}) {
  // While loading, show placeholders rather than the empty message, which would be a false finding.
  if (loading) return <SkeletonList rows={expected} />
  if (!rows.length) {
    return <p className="px-5 py-10 text-center text-[13px] text-paper-soft">{empty}</p>
  }
  const peak = Math.max(1, ...rows.map(valueOf))
  return (
    <ul className="flex flex-col gap-px p-2">
      {rows.map(row => (
        <li
          key={nameOf(row)}
          className={`relative flex items-center justify-between gap-3 overflow-hidden rounded-[var(--console-radius-sm)] px-3 text-[13px] transition-colors duration-150 ease-out-soft hover:bg-[color:var(--console-row-hover)] ${dense ? 'py-1' : 'py-1.5'}`}
        >
          <span
            aria-hidden="true"
            className="absolute inset-y-0 left-0 rounded-[var(--console-radius-sm)] bg-[color:var(--wash-accent)] transition-[width] duration-300 ease-out-soft"
            style={{ width: `${Math.max(1.5, (valueOf(row) / peak) * 100)}%` }}
          />
          <span className="relative truncate">{nameOf(row)}</span>
          <span className="relative flex-shrink-0 font-mono tabular-nums text-paper-soft">
            {formatValue(valueOf(row))}
          </span>
        </li>
      ))}
    </ul>
  )
}

/** A status word with a colored dot set by `tone`. */
export function Badge({ tone = 'plain', title, children }) {
  return (
    <span className="console-badge" data-tone={tone} title={title}>
      <span className="console-badge-dot" aria-hidden="true" />
      {children}
    </span>
  )
}

/** A label and value pair inside a `<dl>`. */
export function Metric({ label, value, caption, loading }) {
  return (
    <div className="console-metric">
      <dt>{label}</dt>
      <dd>
        {loading ? <SkeletonBar className="my-1 w-14" /> : value}
        {caption && <span>{loading ? <SkeletonBar className="mt-1 w-20" /> : caption}</span>}
      </dd>
    </div>
  )
}

/** A label over a progress bar filled to `share` (0 to 100). */
export function GoalBar({ label, share, loading }) {
  const filled = loading ? 0 : Math.min(100, Math.max(0, Number(share) || 0))
  return (
    <div className="console-goal">
      <p className="console-goal-label">{loading ? <SkeletonBar className="w-36" /> : label}</p>
      <div
        className="console-goal-bar"
        role="progressbar"
        aria-label={loading ? undefined : label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(filled)}
      >
        <span className="console-goal-fill" style={{ '--to': `${filled}%` }} />
      </div>
    </div>
  )
}

/** The scrolling part of a card between its head and foot. */
export function PanelBody({ children, className = '' }) {
  return <div className={`console-card-body ${className}`}>{children}</div>
}

/**
 * The part of a card a chart fills. `minHeight` (px) applies only on phones, where the card
 * has no fixed height; at desk width a floor would push the card's foot out of its cell.
 */
export function PanelFill({ children, className = '', minHeight = 120 }) {
  return (
    <div className={`console-card-fill ${className}`} style={{ '--fill-floor': `${minHeight}px` }}>
      {children}
    </div>
  )
}

/** The message shown in a chart's box when there is no data. */
export function EmptyFill({ children }) {
  return (
    <div className="flex items-center justify-center px-5">
      <p className="text-center text-[13px] text-paper-soft">{children}</p>
    </div>
  )
}

export function PanelFoot({ children, className = '' }) {
  return <div className={`console-card-foot ${className}`}>{children}</div>
}

const NOT_READ = 'That did not load. Try again in a moment.'

// Raw error text from feeds is replaced with plain wording; a section's own sentences and
// node arrays pass through unchanged.
function readable(children) {
  return typeof children === 'string' ? faultMessage(children, NOT_READ) : children
}

/** A card saying why a section has nothing to show. */
export function SectionNotice({ children, area }) {
  return (
    <Panel title="Nothing to Show" area={area}>
      <p className="px-5 py-10 text-center text-[13px] text-paper-soft">{readable(children)}</p>
    </Panel>
  )
}

/** The studio's phone (when given) and support email as links. */
export function ContactLine({ phone }) {
  return (
    <p>
      {phone ? (
        <>
          <a className="console-link" href={`tel:${phone.replace(/[^0-9+]/g, '')}`}>
            {phone}
          </a>
          {' or '}
        </>
      ) : null}
      <a className="console-link" href={`mailto:${SUPPORT_EMAIL}`}>
        {SUPPORT_EMAIL}
      </a>
    </p>
  )
}

// `areas` is a list of row strings, as `grid-template-areas` reads them.
function boardStyle({ areas, cols, rows, gap }) {
  const style = {}
  if (areas) style['--board-areas'] = areas.map(row => `"${row}"`).join(' ')
  if (cols) style['--board-cols'] = cols
  if (rows) style['--board-rows'] = rows
  // Set on the element, not a variable, so it does not inherit into nested boards.
  if (gap !== undefined) style.gap = gap
  return style
}

/**
 * A section's page: a grid at desk width that fits the screen without scrolling, one column on
 * phones. Takes `areas`, `cols`, `rows` and `gap`.
 */
export function ConsolePage({ children, areas, cols, rows, gap, className = '' }) {
  return (
    <div className={`console-page ${className}`} style={boardStyle({ areas, cols, rows, gap })}>
      {children}
    </div>
  )
}

/** A grid inside a page, laid out like ConsolePage. */
export function Board({ children, areas, cols, rows, area, className = '' }) {
  const style = boardStyle({ areas, cols, rows })
  if (area) style['--area'] = area
  return (
    <div className={`console-board ${className}`} style={style}>
      {children}
    </div>
  )
}

/** A named grid cell for anything that is not a card. */
export function Area({ children, area, className = '' }) {
  return (
    <div
      className={`flex min-h-0 min-w-0 flex-col gap-4 ${className}`}
      style={area ? { '--area': area } : undefined}
    >
      {children}
    </div>
  )
}

/** The shared look for a section's failed-read message. */
export function ConsoleError({ children, area }) {
  if (!children) return null
  return (
    <p
      className={`${MONO_LABEL} console-card px-5 py-3 text-[color:var(--warn)]`}
      role="status"
      style={area ? { '--area': area } : undefined}
    >
      {readable(children)}
    </p>
  )
}

/** A list column beside the selected item. The list scrolls on its own from desk width up. */
export function ConsoleSplit({ list, children, area }) {
  return (
    <div
      className="grid min-h-0 items-start gap-4 lg:h-full lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-stretch xl:grid-cols-[24rem_minmax(0,1fr)] 2xl:grid-cols-[28rem_minmax(0,1fr)]"
      style={area ? { '--area': area } : undefined}
    >
      <div className="grid min-h-0 min-w-0 gap-4 lg:h-full lg:auto-rows-[minmax(0,1fr)] [&>*]:min-h-0">
        {list}
      </div>
      <div className="grid min-h-0 min-w-0 gap-4 lg:h-full lg:auto-rows-[minmax(0,1fr)] [&>*]:min-h-0">
        {children}
      </div>
    </div>
  )
}

// `aria-current` both marks the open row for screen readers and draws its highlight, so the two always agree.
export function SplitRow({ name, badge, open, onOpen, children }) {
  return (
    <li className="border-hair-paper border-t first:border-t-0">
      <button
        type="button"
        aria-current={open ? 'true' : undefined}
        onClick={onOpen}
        className="grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 py-3 text-left transition-colors duration-150 ease-out-soft hover:bg-[color:var(--paper-field)] aria-[current=true]:bg-[color:var(--paper-field)]"
      >
        <span className="grid min-w-0 gap-0.5">
          <span className="truncate text-[13px] font-medium text-ink-paper">{name}</span>
          <span className="text-paper-faint truncate text-[12px]">{children}</span>
        </span>
        <Badge tone={badge.tone}>{badge.label}</Badge>
      </button>
    </li>
  )
}

/**
 * A row of tabs for a section's views; tabs wrap rather than scroll so none are hidden.
 * A tab's `count` shows a placeholder while loading.
 */
export function ViewNav({ views, current, onPick, label, loading }) {
  return (
    <nav className="console-views" aria-label={label}>
      {views.map(view => (
        <button
          key={view.key}
          type="button"
          onClick={() => onPick(view.key)}
          aria-current={current === view.key ? 'page' : undefined}
        >
          <span className="console-views-name">{view.label}</span>
          {view.count === undefined ? null : view.loading || loading ? (
            <SkeletonBar className="w-5" height="h-2.5" />
          ) : (
            <span className="console-views-count">{view.count}</span>
          )}
        </button>
      ))}
    </nav>
  )
}
