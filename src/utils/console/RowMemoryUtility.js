// Placeholder row count and height are measured from the last real render and kept in
// session storage (gone next visit, when the window size may differ), so the page does not jump.

/** The placeholder shape; `lastHeight` absorbs the rounding so the block ends where the real one did. */
export function recalledRows(key, rows, height) {
  try {
    const stored = JSON.parse(window.sessionStorage.getItem(key) || 'null')
    if (stored?.rows > 0 && stored?.height > 0) {
      const remainder = stored.total
        ? stored.total - (stored.rows - 1) * stored.height
        : stored.height
      return {
        rows: stored.rows,
        height: `${stored.height}px`,
        lastHeight: `${Math.max(1, remainder)}px`,
      }
    }
  } catch {
    // Private browsing refuses the read; the caller's fallback covers it.
  }
  return { rows, height, lastHeight: height }
}

// A list has no `rows`, so the count falls back to children; otherwise non-tables are never recorded.
export function rememberRows(key, body) {
  const count = body?.rows?.length ?? body?.children?.length
  if (!count) return
  try {
    // Snapped to the half pixel rows paint at; the raw mean leaves placeholder rows slightly short.
    const total = body.getBoundingClientRect().height
    const height = Math.round((total / count) * 2) / 2
    if (height > 0) {
      window.sessionStorage.setItem(key, JSON.stringify({ rows: count, height, total }))
    }
  } catch {
    // Storage refused; the placeholder uses its default next time.
  }
}
