import { Link } from 'react-router-dom'
import { BrandLogo } from '@components/marks/BrandLogo'

/**
 * Rows on rules. A row with a `to` is a link across its whole width.
 *
 * @param {object} props
 * @param {{ title: string, logo?: string, detail?: import('react').ReactNode, meta?: import('react').ReactNode, to?: string }[]} props.items
 *   `logo` is a `BrandLogo` name, for a row about that company's product.
 * @param {'normal' | 'large'} [props.size]
 */
export function RuledList({ items, size = 'normal' }) {
  const metas = items.some(item => item.meta) ? 'has-meta' : ''
  return (
    <ul className={`tu-rows is-${size} ${metas}`.trim()}>
      {items.map(({ title, logo, detail, meta, to }) => {
        const Row = to ? Link : 'div'
        return (
          <li key={to ?? title}>
            <Row className="tu-row" to={to}>
              <b className={logo ? 'tu-brand' : undefined}>
                {logo && <BrandLogo name={logo} />}
                {title}
              </b>
              {detail && <span>{detail}</span>}
              {meta && <span>{meta}</span>}
            </Row>
          </li>
        )
      })}
    </ul>
  )
}
