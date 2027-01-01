import { browserStore } from '../storage/StorageService'

const NARROW_KEY = 'taylorurl_console_narrow'

// Stored as IDs joined by commas; empty means every site.
const SCOPE_KEY = 'taylorurl_console_scope'

// Read after the first render, not during it: routes are prerendered with the defaults, and a
// first render that differs makes React throw away the served HTML.
export function storedNarrow() {
  try {
    return window.localStorage.getItem(NARROW_KEY) === 'true'
  } catch {
    // Private browsing refuses the read.
    return false
  }
}

export function keepNarrow(narrow) {
  try {
    window.localStorage.setItem(NARROW_KEY, String(narrow))
  } catch {
    // Private browsing refuses the write; the column starts wide next time.
  }
}

export function storedScope() {
  try {
    const held = window.localStorage.getItem(SCOPE_KEY) || ''
    return held.split(',').filter(Boolean)
  } catch {
    return []
  }
}

export function keepScope(scopeKey) {
  try {
    if (scopeKey) window.localStorage.setItem(SCOPE_KEY, scopeKey)
    else window.localStorage.removeItem(SCOPE_KEY)
  } catch {
    // Private browsing refuses the write; the console opens on every site next time.
  }
}

const PREVIEW_KEY = 'taylorurl_console_preview'

// Session storage, not local: a preview must not survive into a later visit or another tab.
function store() {
  return browserStore('sessionStorage')
}

export function heldPreview() {
  const held = store()
  if (!held) return false
  try {
    return held.getItem(PREVIEW_KEY) === 'on'
  } catch {
    return false
  }
}

export function holdPreview() {
  const held = store()
  if (!held) return
  try {
    held.setItem(PREVIEW_KEY, 'on')
  } catch {
    // A full or refused store costs the preview and nothing else.
  }
}

export function dropPreview() {
  const held = store()
  if (!held) return
  try {
    held.removeItem(PREVIEW_KEY)
  } catch {
    // A store that cannot be read never entered a preview.
  }
}
