// Spots an error the browser refused to describe and names the scripts that could have thrown it.
// PageScriptPluginService.js writes this into the page as typed, so only syntax old engines parse goes here.
/* eslint no-empty: ["error", { "allowEmptyCatch": true }], no-unused-vars: ["error", { "caughtErrors": "none" }] */

// "Script error." means the browser hid a cross-origin error. The site's own scripts all
// report in full, so this is held, with the hosts that could have caused it.
export function muted(event) {
  return (
    (!event.message || event.message === 'Script error.') &&
    !event.filename &&
    !event.lineno &&
    !event.error
  )
}
// Cross-origin scripts without `crossorigin`. Google's host can appear here because its tag
// adds more scripts that this page can't mark.
export function opaqueHosts() {
  var hosts = []
  try {
    var found = document.getElementsByTagName('script')
    for (var i = 0; i < found.length; i += 1) {
      if (!found[i].src || found[i].crossOrigin) continue
      var host = new URL(found[i].src, location.href).hostname
      if (host === location.hostname) continue
      if (hosts.indexOf(host) < 0) hosts.push(host)
    }
  } catch (ignored) {}
  return hosts
}
