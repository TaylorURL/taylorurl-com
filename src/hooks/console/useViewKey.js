import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'

/**
 * Which of a section's views is open, kept in the address so back, reload and links work.
 * The first view is the default and sets no parameter.
 * @param {ReadonlyArray<{key: string}>} views The views, first one default.
 * @param {{key?: string}} [options] The parameter the view is held under.
 * @returns {[string, (next: string, extra?: Record<string, string|number|null|undefined>) => void, URLSearchParams]}
 *   The open view, the move to another, and every parameter as it stands.
 */
export function useViewKey(views, { key = 'view' } = {}) {
  const [params, setParams] = useSearchParams()
  const fallback = views[0].key
  const held = params.get(key)
  const view = views.some(one => one.key === held) ? held : fallback

  const go = useCallback(
    (next, extra = {}) => {
      setParams(current => {
        const search = new URLSearchParams(current)
        if (!next || next === fallback) search.delete(key)
        else search.set(key, next)
        for (const [name, value] of Object.entries(extra)) {
          if (value === null || value === undefined || value === '') search.delete(name)
          else search.set(name, String(value))
        }
        return search
      })
    },
    [setParams, key, fallback]
  )

  return [view, go, params]
}
