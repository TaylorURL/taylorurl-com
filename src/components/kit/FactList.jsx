import { CARD, TYPE } from '../../constants/kit/KitStyleConstants'

/** A label over a value, a few to a card: how long, what it costs, what comes after. */
export function FactList({ items, className = '' }) {
  return (
    <dl className={`${CARD} space-y-4 px-6 py-5 ${className}`.trim()}>
      {items.map(({ label, value }) => (
        <div key={label}>
          <dt className={TYPE.small}>{label}</dt>
          <dd className="mt-0.5 text-[16px] font-medium leading-[1.4] text-ink">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
