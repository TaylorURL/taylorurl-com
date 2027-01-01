// The favicon each site answered with, kept until the tab closes.

const MEMORY = 'taylorurl_console_site_icons'

function remembered() {
  try {
    return JSON.parse(window.sessionStorage.getItem(MEMORY) || '{}')
  } catch {
    // Private browsing can refuse storage; icons are then looked up again.
    return {}
  }
}

export function remember(host, url) {
  try {
    const held = remembered()
    held[host] = url
    window.sessionStorage.setItem(MEMORY, JSON.stringify(held))
  } catch {
    // Storage refused; the icon is looked up again next time.
  }
}

/** Where a live favicon attempt stands: a URL, null for none, undefined for untried. */
export function held(host) {
  return remembered()[host]
}
