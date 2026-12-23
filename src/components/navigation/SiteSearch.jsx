import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowUpRight, CornerDownLeft, Search } from 'lucide-react'
import { SEARCH_ENTRIES, SEARCH_STARTERS } from '@constants/pages/SearchIndexConstants'
import { useScrollLock } from '@hooks/scroll/useScrollLock'
import { rankEntries, splitMatch } from '@utils/search/SearchUtility'
import './SiteSearch.css'

// What fits above the fold on a phone. A longer list turns search into scrolling.
const RESULT_LIMIT = 8

/** The line under a row: the page summary, or the section name when there is none. */
const rowNote = entry => entry.summary || entry.section

function Marked({ text, query }) {
  const { before, hit, after } = splitMatch(text, query)
  if (!hit) return text
  return (
    <>
      {before}
      <mark className="site-search-hit">{hit}</mark>
      {after}
    </>
  )
}

/**
 * Site search. Loaded only when opened, because its index holds the whole blog,
 * so it has no exit animation. Focus stays in the input while arrow keys move through rows.
 */
export default function SiteSearch({ onClose }) {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [cursor, setCursor] = useState(0)
  const fieldRef = useRef(null)
  const listRef = useRef(null)
  const listId = useId()

  const results = useMemo(
    () => (query.trim() ? rankEntries(SEARCH_ENTRIES, query, RESULT_LIMIT) : SEARCH_STARTERS),
    [query]
  )
  const active = results[cursor]

  // A new query is a new list, and a cursor left where it was points at
  // whichever row happens to have landed in that position.
  useEffect(() => setCursor(0), [query])

  // Returns focus to where it was, so a keyboard user is not sent back to the top.
  useEffect(() => {
    const opener = document.activeElement
    // Twice: once now, and once on the next frame for the case where the
    // portal's own mount moves focus after this effect has run.
    fieldRef.current?.focus()
    const frame = requestAnimationFrame(() => fieldRef.current?.focus())
    return () => {
      cancelAnimationFrame(frame)
      if (opener instanceof HTMLElement && document.contains(opener)) opener.focus()
    }
  }, [])

  useScrollLock()

  // `nearest` so the list scrolls only when the cursor reaches an edge.
  useEffect(() => {
    listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [cursor, query])

  const open = entry => {
    if (!entry) return
    onClose()
    if (entry.href) window.open(entry.href, '_blank', 'noopener,noreferrer')
    else navigate(entry.to)
  }

  const step = delta => {
    if (!results.length) return
    setCursor(at => (at + delta + results.length) % results.length)
  }

  const handleKeyDown = event => {
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
      return
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      step(1)
      return
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      step(-1)
      return
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      open(active)
    }
  }

  // Portalled: the bar is its own stacking context, so nothing inside it can rise above the page.
  return createPortal(
    <div
      className="site-search tu"
      onPointerDown={event => event.target === event.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search TaylorURL"
        className="site-search-card"
        onKeyDown={handleKeyDown}
      >
        <div className="site-search-field">
          <Search className="site-search-glyph h-4 w-4" aria-hidden="true" strokeWidth={1.75} />
          <input
            ref={fieldRef}
            type="search"
            role="combobox"
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="Search services, trades, towns, and articles"
            aria-label="Search the site"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={active ? `${listId}-${cursor}` : undefined}
            autoComplete="off"
            autoCorrect="off"
            spellCheck="false"
            className="site-search-input"
          />
          <button type="button" className="site-search-dismiss" onClick={onClose}>
            Esc
          </button>
        </div>

        {results.length ? (
          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            aria-label="Results"
            className="site-search-list"
          >
            {results.map((entry, index) => {
              const Row = entry.href ? 'a' : Link
              const link = entry.href
                ? { href: entry.href, target: '_blank', rel: 'noopener noreferrer' }
                : { to: entry.to }
              return (
                <li key={entry.id}>
                  <Row
                    {...link}
                    id={`${listId}-${index}`}
                    role="option"
                    aria-selected={index === cursor}
                    data-active={index === cursor}
                    className="site-search-row"
                    onClick={onClose}
                    onMouseMove={() => setCursor(index)}
                  >
                    {entry.mark ? (
                      <entry.mark
                        className="site-search-mark h-5 w-5 shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <span className="w-5 shrink-0" aria-hidden="true" />
                    )}
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="site-search-label truncate">
                        <Marked text={entry.label} query={query} />
                      </span>
                      <span className="site-search-note truncate">{rowNote(entry)}</span>
                    </span>
                    {entry.href ? (
                      <ArrowUpRight
                        className="site-search-tail h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <CornerDownLeft
                        className="site-search-tail h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </Row>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="site-search-empty">
            No page matches that. Try a service, a trade, a town, or a word from an article.
          </p>
        )}

        {/* Polite, so a screen reader waits for a pause in typing. */}
        <span aria-live="polite" className="sr-only">
          {query.trim()
            ? `${results.length} ${results.length === 1 ? 'result' : 'results'}`
            : 'Type to search'}
        </span>
      </div>
    </div>,
    document.body
  )
}
