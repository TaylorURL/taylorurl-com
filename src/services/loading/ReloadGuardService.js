// One reload budget shared by the error boundary and lazyWithRetry, so a broken build reloads once, not forever.
const RELOAD_GUARD_KEY = 'taylorurl:chunk-reload-at'
const RELOAD_GUARD_MS = 20000

/**
 * @returns {boolean} True while this tab's chunk-failure reload window is still open.
 */
export function recentlyReloaded() {
  try {
    const last = Number(window.sessionStorage.getItem(RELOAD_GUARD_KEY))
    return Number.isFinite(last) && Date.now() - last < RELOAD_GUARD_MS
  } catch {
    return false
  }
}

/**
 * Records that a chunk-failure reload is being taken now.
 * @returns {boolean} False when the mark did not stay, where a reload could repeat without end.
 */
export function markReloaded() {
  try {
    window.sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()))
    return recentlyReloaded()
  } catch {
    return false
  }
}
