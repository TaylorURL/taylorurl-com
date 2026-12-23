import { useMemo, useRef } from 'react'
import { useCurrentPart } from '@hooks/scroll/useCurrentPart'

const stateOf = (index, current) =>
  index === current ? 'is-now' : index < current ? 'is-read' : undefined

/**
 * The article drawn to length, held under the header while it is read, the stretch being read
 * marked. On a computer each heading's stretch is a link to it. On a phone the whole bar is one
 * control that names the heading being read and opens into all of them.
 * @param {{ parts: Array<{ id?: string, text?: string, words: number }> }} props
 */
export default function ArticleBar({ parts }) {
  const list = useRef(null)
  const headed = useMemo(() => parts.filter(part => part.id), [parts])
  const ids = useMemo(() => headed.map(part => part.id), [headed])
  const current = useCurrentPart(ids)
  const intro = parts.find(part => !part.id)

  // `inside` is what a heading's stretch holds: a link, or nothing where the bar is only a drawing.
  const stretches = (Tag, inside) => (
    <>
      {intro && (
        <Tag className={current < 0 ? 'is-now' : 'is-read'} style={{ flexGrow: intro.words }} />
      )}
      {headed.map((part, index) => (
        <Tag key={part.id} className={stateOf(index, current)} style={{ flexGrow: part.words }}>
          {inside?.(part, index)}
        </Tag>
      ))}
    </>
  )

  return (
    <nav aria-label="In this article" className="tu-article-bar">
      <ol className="tu-article-stretches">
        {stretches('li', (part, index) => (
          <a
            href={`#${part.id}`}
            title={part.text}
            aria-label={part.text}
            aria-current={index === current ? 'location' : undefined}
          />
        ))}
      </ol>
      <details
        ref={list}
        onBlur={event => {
          const next = event.relatedTarget
          if (next && !list.current.contains(next)) list.current.open = false
        }}
      >
        <summary>
          <span className="tu-article-drawing" aria-hidden="true">
            {stretches('i')}
          </span>
          <span className="tu-article-here">{headed[current]?.text ?? 'In this article'}</span>
        </summary>
        <ol>
          {headed.map((part, index) => (
            <li key={part.id}>
              <a
                href={`#${part.id}`}
                className={stateOf(index, current)}
                aria-current={index === current ? 'location' : undefined}
                onClick={() => {
                  list.current.open = false
                }}
              >
                {part.text}
              </a>
            </li>
          ))}
        </ol>
      </details>
    </nav>
  )
}
