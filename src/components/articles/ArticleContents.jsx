import { useMemo, useRef } from 'react'
import { useCurrentPart } from '@hooks/scroll/useCurrentPart'

/**
 * The article's headings as links, the one being read marked. On a computer they stand beside the
 * text. On a phone they fold into one row above it.
 * @param {{ parts: Array<{ id?: string, text?: string }> }} props
 */
export default function ArticleContents({ parts }) {
  const fold = useRef(null)
  const headed = useMemo(() => parts.filter(part => part.id), [parts])
  const ids = useMemo(() => headed.map(part => part.id), [headed])
  const current = useCurrentPart(ids)
  if (headed.length === 0) return null

  const list = onPick => (
    <ol>
      {headed.map((part, index) => (
        <li key={part.id}>
          <a
            href={`#${part.id}`}
            aria-current={index === current ? 'location' : undefined}
            onClick={onPick}
          >
            {part.text}
          </a>
        </li>
      ))}
    </ol>
  )

  return (
    <nav aria-label="In this article" className="tu-contents">
      <details ref={fold}>
        <summary>In this article</summary>
        {list(() => {
          fold.current.open = false
        })}
      </details>
      <div>
        <p>In this article</p>
        {list()}
      </div>
    </nav>
  )
}
