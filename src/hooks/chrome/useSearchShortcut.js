import { useEffect, useRef } from 'react'
import { isTyping } from '@utils/keyboard/KeyboardUtility'

/**
 * Opens search on the modifier shortcut or a bare slash. The slash is ignored inside fields so it
 * can't eat a typed character; the modifier pair works everywhere.
 */
export function useSearchShortcut(onOpen) {
  const latest = useRef(onOpen)
  latest.current = onOpen

  useEffect(() => {
    const handleKeyDown = event => {
      // Something nearer the press has already claimed it -- an open dialog
      // walking its own rows, or a field with its own binding.
      if (event.defaultPrevented) return

      if (event.metaKey || event.ctrlKey) {
        if (event.altKey || event.key.toLowerCase() !== 'k') return
        event.preventDefault()
        latest.current()
        return
      }

      if (event.key !== '/' || isTyping(event.target)) return
      event.preventDefault()
      latest.current()
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])
}
