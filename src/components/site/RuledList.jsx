import { Link } from 'react-router-dom'

/**
 * Rows on rules. A row with a `to` is a link across its whole width.
 *
 * @param {object} props
 * @param {{ title: string, detail?: import('react').ReactNode, meta?: import('react').ReactNode, to?: string }[]} props.items
 * @param {'normal' | 'large'} [props.size]
 */
export function RuledList({ items, size = 'normal' }) {
  const metas = items.some(item => item.meta) ? 'has-meta' : ''
  return (
    <ul className={`tu-rows is-${size} ${metas}`.trim()}>
      {items.map(({ title, detail, meta, to }) => {
        const Row = to ? Link : 'div'
        return (
          <li key={to ?? title}>
            <Row className="tu-row" to={to}>
              <b>{title}</b>
              {detail && <span>{detail}</span>}
              {meta && <span>{meta}</span>}
            </Row>
          </li>
        )
      })}
    </ul>
  )
}
