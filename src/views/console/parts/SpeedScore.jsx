import { band } from '../../../utils/console/SpeedUtility'

export function SpeedScore({ value, loading, name }) {
  if (loading) return <span className="console-score console-skeleton" aria-hidden="true" />
  const known = value !== null && value !== undefined
  return (
    <span className="console-score" data-tone={band(value)}>
      {name && <span className="sr-only">{name} </span>}
      {known ? value : '—'}
    </span>
  )
}
