import { Search } from 'lucide-react'
import { warm } from '@services/loading/LazyWithRetryService'

/**
 * Loads the search chunk on hover or focus so the panel opens at once.
 */
export function NavSearchEntry({ className, labelClass, markClass, onOpen }) {
  return (
    <button
      type="button"
      className={className}
      onClick={onOpen}
      onPointerEnter={() => warm(() => import('./SiteSearch'))}
      onFocus={() => warm(() => import('./SiteSearch'))}
      aria-label="Search"
      aria-keyshortcuts="Meta+K Control+K"
    >
      <Search className={markClass} strokeWidth={1.75} aria-hidden="true" />
      <span className={labelClass}>Search</span>
    </button>
  )
}
