import { Check } from 'lucide-react'

/** What is included, a check beside each. */
export function CheckList({ items }) {
  return (
    <ul className="tu-checks">
      {items.map(item => (
        <li key={item}>
          <Check strokeWidth={2.4} aria-hidden="true" />
          {item}
        </li>
      ))}
    </ul>
  )
}
