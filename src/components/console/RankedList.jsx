import { SkeletonList } from './SkeletonList'

// Past this share of the top row a bar is long enough to hold its own name.
const INSIDE = 46

// And past this one the row's closing note is on the bar too.
const FULL = 82

function Name({ row, style }) {
  return (
    <span className="console-ranked-name" style={style}>
      <b>{row.text}</b>
      {row.icon}
      <span>{row.name}</span>
    </span>
  )
}

/**
 * A ranked list of bars. A row is `{key, name, value, text, icon, end, live, color, ink, title, onPick}`;
 * one with `onPick` is a button.
 */
export function RankedList({ rows, empty, loading, waiting = 6 }) {
  // While loading, show placeholders rather than the empty message, which would be a false finding.
  if (loading) return <SkeletonList rows={waiting} />
  if (!rows.length) return <p className="console-none">{empty}</p>
  const peak = Math.max(1, ...rows.map(row => row.value))
  return (
    <ul className="console-ranked">
      {rows.map(row => {
        const share = Math.max(2, (row.value / peak) * 100)
        const inside = share > INSIDE
        const full = share > FULL
        const Row = row.onPick ? 'button' : 'div'
        return (
          <li key={row.key}>
            <Row
              className="console-ranked-row"
              {...(row.onPick ? { type: 'button', onClick: row.onPick } : {})}
              data-inside={inside}
              data-full={full}
              title={row.title}
              style={{ '--series': row.color, '--series-ink': row.ink }}
            >
              <span
                aria-hidden="true"
                className="console-ranked-fill"
                style={{ width: `${share}%` }}
              >
                {inside && !full && <Name row={row} />}
              </span>
              <Name
                row={row}
                style={inside ? undefined : { paddingLeft: `calc(${share}% + 10px)` }}
              />
              {row.end && (
                <span className={`console-ranked-end ${row.live ? 'is-live' : ''}`}>{row.end}</span>
              )}
            </Row>
          </li>
        )
      })}
    </ul>
  )
}
