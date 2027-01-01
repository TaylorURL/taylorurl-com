// Tells vendor beacons, the page's own tags and its self-recovering checks apart by address.
// PageScriptPluginService.js writes this into the page as typed, so only syntax old engines parse goes here.
/* eslint no-empty: ["error", { "allowEmptyCatch": true }], no-unused-vars: ["error", { "caughtErrors": "none" }] */

// Beacons Google's and Meta's scripts send on their own. Blockers and crawlers drop them,
// so failures are held. Loader hosts are left out: those failures are the site's.
var beaconHosts = [
  'doubleclick.net',
  'googleadservices.com',
  'googlesyndication.com',
  'google-analytics.com',
  'analytics.google.com',
]
// Beacon paths on hosts the site also links to, told apart only by path. Without
// `/measurement/conversion`, forms sent from blocked networks would file false faults.
var beaconPaths = {
  'google.com': ['/pagead', '/ccm', '/rmkt', '/ads', '/g/collect', '/measurement'],
  'facebook.com': ['/tr'],
}
// Google's loader also pulls extra containers from the same host and path. Only the tag
// this page wrote is the site's; with no record of it, everything reports.
function vendorChain(host, href) {
  var written = window.__siteTags
  if (!written || !written.length) return false
  var ours = false
  for (var i = 0; i < written.length; i += 1) {
    if (written[i] === href) return false
    var at
    try {
      at = new URL(written[i]).hostname.toLowerCase()
    } catch (ignored) {
      continue
    }
    if (at === host) ours = true
  }
  return ours
}
// The opposite of `vendorChain`: an address this page wrote. Held here; the tag block
// decides, since only it knows whether the other tag loaded.
export function siteTag(address) {
  var written = window.__siteTags
  if (!written || !written.length) return false
  var href
  try {
    href = new URL(String(address || ''), location.href).href
  } catch (ignored) {
    return false
  }
  for (var i = 0; i < written.length; i += 1) if (written[i] === href) return true
  return false
}
export function marketingBeacon(address) {
  var host, path
  try {
    var parsed = new URL(String(address || ''), location.href)
    host = parsed.hostname.toLowerCase()
    path = parsed.pathname
  } catch (ignored) {
    return false
  }
  if (vendorChain(host, parsed.href)) return true
  for (var i = 0; i < beaconHosts.length; i += 1) {
    var domain = beaconHosts[i]
    if (host === domain || host.slice(-(domain.length + 1)) === '.' + domain) return true
  }
  var paths = beaconPaths[host.replace(/^www\./, '')]
  if (paths) {
    for (var j = 0; j < paths.length; j += 1) {
      if (path === paths[j] || path.indexOf(paths[j] + '/') === 0) return true
    }
  }
  return false
}
// lazyWithRetry's newer-build check runs only after a chunk has failed, and its own
// failure is ignored there. Reporting it would file the home page as down.
export function buildProbe(address) {
  var parsed
  try {
    parsed = new URL(String(address || ''), location.href)
  } catch (ignored) {
    return false
  }
  if (parsed.origin !== location.origin) return false
  if (parsed.pathname !== location.pathname) return false
  return /^[0-9]+\.[a-z0-9]+$/.test(parsed.searchParams.get('build') || '')
}
// The chat widget's availability check retries four times and recovers on its own, so a
// failed check is held. The widget reports if all four fail; message sends still report.
export function chatProbe(address, method) {
  if (String(method || 'GET').toUpperCase() !== 'GET') return false
  var parsed
  try {
    parsed = new URL(String(address || ''), location.href)
  } catch (ignored) {
    return false
  }
  if (parsed.origin !== location.origin) return false
  return parsed.pathname === '/api/live-chat'
}
