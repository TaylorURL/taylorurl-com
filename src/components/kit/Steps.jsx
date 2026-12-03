import { CARD, TYPE } from '../../constants/kit/KitStyleConstants'

const STEP_COLUMNS = {
  1: '',
  2: 'md:grid-cols-2',
  3: 'md:grid-cols-3',
  4: 'md:grid-cols-2 lg:grid-cols-4',
}

/** Numbered steps as a row of cards: what happens, in order. */
export function Steps({ items, className = '' }) {
  const columns = STEP_COLUMNS[Math.min(items.length, 4)] ?? 'md:grid-cols-3'
  return (
    <ol className={`wa-stagger grid gap-5 lg:gap-6 ${columns} ${className}`.trim()}>
      {items.map((item, index) => (
        <li key={item.title} className={`${CARD} p-8 sm:p-10`}>
          <span className="block text-[44px] font-normal leading-none tracking-[-0.04em] text-[color:var(--blue-hi)]">
            {String(index + 1).padStart(2, '0')}
          </span>
          <h3 className={`${TYPE.h3} mt-8`}>{item.title}</h3>
          {item.body && <p className={`${TYPE.body} mt-3`}>{item.body}</p>}
        </li>
      ))}
    </ol>
  )
}
