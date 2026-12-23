import { useEffect, useMemo, useRef, useState } from 'react'
import { useCurrentPart } from '@hooks/scroll/useCurrentPart'

/**
 * The numbered clauses as links. On a phone it stays under the header as one line naming the clause
 * being read, and opens into the list; on a computer the list stands beside the text.
 * @param {{ clauses: Array<{ id: string, number: number, title: string }> }} props
 */
export default function LegalContents({ clauses }) {
  const nav = useRef(null)
  const list = useRef(null)
  const [cut, setCut] = useState(false)
  const ids = useMemo(() => clauses.map(clause => clause.id), [clauses])
  const current = useCurrentPart(ids)

  // The stylesheet shows the list on a computer either way; this keeps what is announced in step.
  useEffect(() => {
    const wide = window.matchMedia('(min-width: 1000px)')
    const fit = () => {
      list.current.open = wide.matches
    }
    fit()
    wide.addEventListener('change', fit)
    return () => wide.removeEventListener('change', fit)
  }, [])

  // The column holds its own scroll on a short window: the clause being read is kept in it, and a
  // rule is drawn under it while there is more below.
  useEffect(() => {
    const row = nav.current.querySelector('.is-now')
    if (!row) return
    for (const box of [nav.current, nav.current.querySelector('ol')]) {
      const { top, bottom } = box.getBoundingClientRect()
      const at = row.getBoundingClientRect()
      if (at.top < top || at.bottom > bottom) {
        box.scrollTop += at.top - (top + bottom) / 2
      }
    }
  }, [current])

  useEffect(() => {
    const box = nav.current
    const look = () => setCut(box.scrollHeight - box.scrollTop - box.clientHeight > 4)
    look()
    box.addEventListener('scroll', look, { passive: true })
    window.addEventListener('resize', look)
    return () => {
      box.removeEventListener('scroll', look)
      window.removeEventListener('resize', look)
    }
  }, [])

  const close = () => {
    if (!window.matchMedia('(min-width: 1000px)').matches) list.current.open = false
  }
  const left = event => {
    const next = event.relatedTarget
    if (next && !list.current.contains(next)) close()
  }

  return (
    <nav ref={nav} aria-label="Contents" className={`tu-contents ${cut ? 'is-cut' : ''}`.trim()}>
      <details ref={list} onBlur={left}>
        <summary>
          <h2>Contents</h2>
          {current >= 0 && <span aria-hidden="true">{clauses[current].title}</span>}
        </summary>
        <ol>
          {clauses.map((clause, index) => (
            <li key={clause.id}>
              <span>{clause.number}</span>
              <a
                href={`#${clause.id}`}
                onClick={close}
                className={index === current ? 'is-now' : undefined}
                aria-current={index === current ? 'location' : undefined}
              >
                {clause.title}
              </a>
            </li>
          ))}
        </ol>
      </details>
    </nav>
  )
}
