import { Globe, MousePointerClick } from 'lucide-react'
import { BrandLogo } from '../marks/BrandLogo'

// Hosts that send visitors, by the company that owns them.
const BRANDS = [
  [/(^|\.)google\b/, 'google'],
  [/(^|\.)(facebook|fb)\b/, 'facebook'],
  [/(^|\.)instagram\b/, 'instagram'],
  [/(^|\.)bing\b/, 'microsoft'],
  [/(^|\.)linkedin\b/, 'linkedin'],
  [/(^|\.)(x|twitter|t)\.(com|co)$/, 'x'],
]

/** Where a visit came from, as that company's own logo. `labelled` names it for a screen reader. */
export function SourceMark({ name, labelled }) {
  const host = String(name || '').toLowerCase()
  const brand = BRANDS.find(([pattern]) => pattern.test(host))?.[1]
  const Plain = host === 'direct' ? MousePointerClick : Globe
  return (
    <span className="console-brandmark" title={labelled ? name : undefined}>
      {brand ? <BrandLogo name={brand} /> : <Plain strokeWidth={2.1} aria-hidden="true" />}
      {labelled && <span className="sr-only">from {name}</span>}
    </span>
  )
}
