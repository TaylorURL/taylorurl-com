/**
 * A browser store, or null where reaching it throws (site data blocked) or none exists (prerender).
 * @param {'localStorage'|'sessionStorage'} name Which store.
 * @returns {Storage|null}
 */
export function browserStore(name) {
  try {
    return globalThis[name] ?? null
  } catch {
    return null
  }
}
