import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { m } from 'framer-motion'
import { X } from 'lucide-react'
import { fadeInUp } from '@constants/animations'
import { MONO_LABEL, ROW_HEIGHT } from './lib/tokens'

/**
 * The console's shared furniture: the card, the figure, the placeholder rows,
 * the empty row, the share bar, the ranked list, the side panel a section's
 * controls fold into, and the notice a section shows when it has nothing to
 * show.
 *
 * Every section is built from these rather than each defining its own, which is
 * what keeps every section looking like one dashboard. The card is the unit:
 * one raised surface, a ruled head carrying a name and one line of context, and
 * whatever the section puts inside it. Nothing in a section draws its own
 * border.
 */

export function Panel({ title, aside, children, className = '', busy, loading }) {
  return (
    <m.section {...fadeInUp} aria-busy={busy || loading} className={`console-card ${className}`}>
      {/* The title holds one line and the aside drops below it when there is no
          room, rather than the two sharing a row until the heading breaks
          mid-word - which is what a long aside does to a short title at 375px. */}
      <header className="console-card-head">
        <h2>{title}</h2>
        {/* An aside is a count of what is in the card, and a count of nothing
            read while the read is still out says the card is empty. It waits
            here rather than in each section, so no section can forget it, and
            it holds a placeholder of its own so the head does not change
            height when the figure lands. */}
        {loading ? (
          <p>
            <SkeletonBar className="w-16" />
          </p>
        ) : (
          aside && <p>{aside}</p>
        )}
      </header>
      {children}
    </m.section>
  )
}

/**
 * One pulsing bar, the width of whatever it stands in for.
 *
 * Every placeholder in the console is built from this rather than each section
 * spelling out its own pulse, so they all wait at the same rate and in the same
 * colour, and a reader learns the shape once.
 */
export function SkeletonBar({ className = '', height = 'h-3' }) {
  return (
    <span
      aria-hidden="true"
      className={`block ${height} animate-pulse rounded-[var(--r-tiny)] bg-paper-soft/15 ${className}`}
    />
  )
}

/**
 * The box a chart, a donut or a map fills, held at the chart's own height so
 * nothing under it moves when the series arrives.
 */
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

/**
 * Placeholder rows in the shape of a ranked list: a name against a figure, on
 * the list's own rhythm, so the card is the same height before and after.
 */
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

/**
 * One headline figure.
 *
 * The strip of these under the topbar is the first thing read on every section,
 * so the number carries the weight and everything around it stays quiet: a
 * label above at label scale, the figure at display scale in tabular figures so
 * a column of them lines up, and one line of context under it saying what the
 * number counts. `pulse` marks the one figure that is a live count rather than
 * a total for the window.
 */
/**
 * A section's controls, against the right edge, over the work they act on.
 *
 * A control that is set once and read from after that does not earn a column
 * of the page for the whole visit. The switches, the lists and the job board
 * behind a button leave the section showing what it found rather than what it
 * was configured with, and the panel opens beside the table instead of above
 * it, so nothing the reader was looking at moves to make room.
 *
 * Straight onto the body, because the console frame isolates itself and a
 * z-index inside an isolated element cannot rise past the chrome outside it.
 * The console's token scope goes with it, since a portal leaves the shell that
 * carries it behind.
 *
 * Focus goes to the close button on open and back to whatever opened the panel
 * on close, so a panel opened from the keyboard is a panel the keyboard can
 * leave.
 */
export function SidePanel({ open, title, aside, onClose, children, loading }) {
  const closer = useRef(null)

  // Opening and closing is all this effect answers to. Hanging it on the close
  // handler as well would hand focus back to the button that opened the panel
  // every time the section behind it re-read, which is every few seconds while
  // a job runs and every keystroke in a field inside it.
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
            {/* A panel is opened at the moment the question changes - a filter
                picked, a setting read - so its own head is the most likely
                thing in the console to be counting an answer that has not
                arrived. */}
            {loading ? (
              <p>
                <SkeletonBar className="w-20" />
              </p>
            ) : (
              aside && <p>{aside}</p>
            )}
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

export function StatCard({ label, value, caption, tone = 'plain', pulse, loading }) {
  return (
    <div className="console-stat" data-tone={tone}>
      <p className="console-stat-label">
        {pulse && <span className="console-stat-dot" aria-hidden="true" />}
        {label}
      </p>
      {/* The value holds a minimum height of its own line box, or the
          placeholder comes out a few pixels shorter than the number it stands
          in for and six cards of that pull the whole page up as they resolve.
          Keying on the state makes the figure a new element when it replaces
          the placeholder, which is what lets it animate in rather than
          appear. */}
      <p className="console-stat-value" key={loading ? 'waiting' : 'landed'}>
        {loading ? <span aria-hidden="true" className="console-stat-skeleton" /> : value}
      </p>
      <p className="console-stat-caption">{caption}</p>
    </div>
  )
}

/**
 * Placeholder rows in the shape of the ones replacing them: same cell count,
 * same row height, same column alignment, so nothing shifts when the figures
 * arrive. Hidden from screen readers, which have nothing to read here.
 */
export function SkeletonRows({ cols, rows, height = ROW_HEIGHT.plain, lastHeight = height }) {
  return Array.from({ length: rows }).map((_, row) => (
    <tr
      key={row}
      className="border-hair-paper border-t"
      style={{ height: row === rows - 1 ? lastHeight : height }}
      aria-hidden="true"
    >
      {Array.from({ length: cols }).map((__, cell) => (
        <td key={cell} className="px-5">
          <span
            aria-hidden="true"
            className="block h-3 w-full max-w-[9rem] animate-pulse rounded-[var(--r-tiny)] bg-paper-soft/15"
          />
        </td>
      ))}
    </tr>
  ))
}

export function EmptyRow({ cols, children }) {
  return (
    <tr className="border-hair-paper border-t">
      <td colSpan={cols} className="px-5 py-10 text-center text-[13px] text-paper-soft">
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
 * A ranked list, where the share is the row's own ground rather than a rule
 * under it.
 *
 * `markOf` is optional and returns whatever stands before the name - a site's
 * own icon, most often. A ranking of sites reads faster with them, and a
 * ranking of paths or browsers has nothing to put there, so the caller decides
 * rather than the list.
 *
 * A hairline bar under a name puts three things in a row's height - the name,
 * the figure, and a mark for the share - and on a wide card the name and the
 * figure end up a foot apart with a thread stretched between them. Filling the
 * row instead gives the width back to the ranking: the row is as long as its
 * share, the name sits on it, and the figure closes it, so the shape is read
 * before any of the words are.
 */
export function RankedList({
  rows,
  nameOf,
  valueOf,
  formatValue,
  empty,
  markOf,
  loading,
  expected = 5,
}) {
  // A list that has not been answered for yet is not a list with nothing in
  // it, and saying "no referrers recorded" while the read is still out states
  // a finding the console does not have. `expected` is how long the reader
  // last saw it, so the card does not resize when the rows land.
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
          className="relative flex items-center justify-between gap-3 overflow-hidden rounded-[var(--console-radius-sm)] px-3 py-1.5 text-[13px] transition-colors duration-150 ease-out-soft hover:bg-[color:var(--console-row-hover)]"
        >
          <span
            aria-hidden="true"
            className="absolute inset-y-0 left-0 rounded-[var(--console-radius-sm)] bg-[color:var(--wash-accent)] transition-[width] duration-300 ease-out-soft"
            style={{ width: `${Math.max(1.5, (valueOf(row) / peak) * 100)}%` }}
          />
          {markOf && <span className="relative flex-shrink-0">{markOf(row)}</span>}
          <span className="relative truncate">{nameOf(row)}</span>
          <span className="relative flex-shrink-0 font-mono tabular-nums text-paper-soft">
            {formatValue(valueOf(row))}
          </span>
        </li>
      ))}
    </ul>
  )
}

/**
 * Panels side by side rather than stacked.
 *
 * A ranked list of ten names is three hundred pixels of content, and a section
 * that gives each one the full width of the work region spends a screen height
 * on what would fit in a third of it - so the reader scrolls past three cards to
 * compare two figures that could have been level with each other. Two or three
 * across is the dashboard's shape; one column is what a phone gets.
 */
export function PanelGrid({ children, columns = 2 }) {
  const track = columns === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-2'
  return <div className={`grid gap-4 [&>*]:min-w-0 ${track}`}>{children}</div>
}

/**
 * One state, said in a word and a colour.
 *
 * A dashboard states the same handful of conditions on every section - passing,
 * waiting, refused - and a reader who has learned the shape once reads the next
 * one without reading the word.
 */
export function Badge({ tone = 'plain', title, children }) {
  return (
    <span className="console-badge" data-tone={tone} title={title}>
      {children}
    </span>
  )
}

/**
 * A label against its value, for the facts a section states rather than ranks.
 *
 * A figure with a name beside it is a table of two columns, and building one out
 * of a real table puts a head over it that repeats what every label already
 * says.
 */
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

/** The block a card closes on: a note, a total, or the control that acts on it. */
export function PanelFoot({ children, className = '' }) {
  return <div className={`console-card-foot ${className}`}>{children}</div>
}

/**
 * What a section says when a read failed with nothing behind it, when it
 * succeeded with nothing in it, or when there is no site in scope to ask about.
 * Three different sentences, because they are three different situations.
 */
export function SectionNotice({ children }) {
  return (
    <Panel title="Nothing to Show">
      <p className="px-5 py-10 text-center text-[13px] text-paper-soft">{children}</p>
    </Panel>
  )
}

/**
 * The page a console section fills.
 *
 * Every section is one column of stacked cards on the same rhythm, so a reader
 * moving between sections is never re-learning where things sit. A section that
 * wants two columns reaches for ConsoleRail inside this, not for a layout of
 * its own.
 */
export function ConsolePage({ children }) {
  // A grid item sizes to its content before it sizes to its track, so a wide
  // chart or a table inside one pushes the column past the viewport instead of
  // scrolling inside its own card. Letting every card shrink is what keeps the
  // page itself from scrolling sideways.
  return <div className="grid gap-4 [&>*]:min-w-0">{children}</div>
}

/**
 * What a section says when the read behind it failed.
 *
 * The wording is the section's, because only the section knows what it was
 * asking for. Everything around the wording is here, because a failure that
 * looked different in each section would read as a different kind of failure.
 */
export function ConsoleError({ children }) {
  if (!children) return null
  return (
    <p className={`${MONO_LABEL} console-card px-5 py-3 text-[color:var(--warn)]`} role="status">
      {children}
    </p>
  )
}

/**
 * A section's work beside the controls that act on it.
 *
 * A table under a stack of switches is a table the reader scrolls past the
 * controls to reach, every time, and the controls are gone from view by the
 * moment they act on something. Side by side, the rail stays on screen while
 * the list moves under it.
 *
 * One column until there is width for two. A rail squeezed into a narrow
 * viewport is a second column of nothing, so below the breakpoint the rail
 * simply follows the work, which is the order it reads in anyway.
 *
 * The work fills the room it is given, the same as every other section. A card
 * whose contents read badly that wide holds them to their own measure inside
 * it; holding the card back instead leaves the page indented from a margin
 * that is not there, or stranded beside a column of nothing.
 */
export function ConsoleRail({ children, rail }) {
  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="grid min-w-0 gap-4">{children}</div>
      <div className="grid gap-4 xl:sticky xl:top-0">{rail}</div>
    </div>
  )
}

/**
 * A list of things beside the one of them being looked at.
 *
 * The rail puts a narrow column of controls next to the work. This is the
 * other arrangement: the list is the narrow column and the work is whatever
 * has been picked out of it, which is the shape anything read one at a time
 * takes. A message, a document, a record - the list is the way to it, the
 * reading is the thing itself, and the reading takes the room.
 *
 * The list holds its own scroll once there is width for two columns, so moving
 * down a long list does not carry the thing being read off the top of the
 * screen. Below that width there is no second column to keep still, and the
 * two stack in the order they read in.
 */
export function ConsoleSplit({ list, children }) {
  return (
    <div className="grid items-start gap-4 xl:grid-cols-[24rem_minmax(0,1fr)] 2xl:grid-cols-[28rem_minmax(0,1fr)]">
      <div className="grid min-w-0 gap-4 xl:sticky xl:top-0 xl:max-h-[calc(100dvh-var(--console-bar-h)-3rem)] xl:overflow-y-auto xl:overscroll-contain">
        {list}
      </div>
      <div className="grid min-w-0 gap-4">{children}</div>
    </div>
  )
}

/**
 * The views a section splits into, as a row of tabs under its figures.
 *
 * A section with more than one thing to show - a queue, a list, a set of
 * letters, a job board - is read one thing at a time, and a page that stacks
 * all of them is a page scrolled through to find the one wanted. The row
 * names each and marks the open one, and the open one is held in the address
 * by `useView`, so the back button and a link both land on a view rather than
 * on the front of a section.
 *
 * A count beside a name is the one figure worth carrying onto the tab: what
 * is waiting in that view. It waits for the read like every other figure, so
 * a tab is never counted at nought before the answer lands.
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
          {view.label}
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
