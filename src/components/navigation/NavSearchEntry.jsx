import { Search } from 'lucide-react'
import { useModifierLabel } from '@utils/keyboard/KeyboardUtility'
import { warm } from '@utils/loading/LazyWithRetryUtility'

/**
 * Loads the search chunk on hover or focus so the panel opens at once.
 * The shortcut key is filled in after mount so server and browser markup match.
 */
export function NavSearchButton({ className, labelClass, markClass, shortcut = false, onOpen }) {
  const modifier = useModifierLabel()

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
      {shortcut && <kbd className="nav-search-kbd">{`${modifier}K`}</kbd>}
    </button>
  )
}
