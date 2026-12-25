// Tells the browser's own scripts, extensions and in-app injections from the site by their stacks.
// PageScriptPluginService.js writes this into the page as typed, so only syntax old engines parse goes here.

// A stack naming only extension scripts is the visitor's browser, not the site.
export function extensionOnly(stack) {
  var schemes = String(stack || '').match(/[a-z][a-z0-9+.-]*:\/\//gi)
  if (!schemes) return false
  for (var i = 0; i < schemes.length; i += 1) {
    var scheme = schemes[i].slice(0, -3).toLowerCase()
    if (scheme.slice(-9) !== 'extension') return false
  }
  return true
}
// Stackless rejections from browser-extension APIs, like Safari's `runtime.sendMessage`.
// The site never calls these, so they come from the browser; any site frame still reports.
var extensionApis =
  /\b(?:runtime\.(?:sendMessage|connect|sendNativeMessage|lastError|getURL)|tabs\.(?:sendMessage|query|connect))\b/
export function extensionApiOnly(message, stack) {
  if (String(stack || '')) return false
  return extensionApis.test(String(message || ''))
}
// The CefSharp error from Microsoft Defender's Safe Links scanner, which opens emailed
// links. Its IDs change each visit so it can't be grouped; a site frame still reports.
var hostBridgeMiss = /^Object Not Found Matching Id:\d+, MethodName:\S+, ParamCount:\d+$/
export function hostBridgeOnly(message, stack) {
  if (String(stack || '')) return false
  return hostBridgeMiss.test(String(message || '').trim())
}
// In-app web views name injected frames `user-script:`, with no `//`. A stack of only those
// belongs to the host app; one site frame (`://`) sends it back to reporting.
export function injectedScriptOnly(stack) {
  var text = String(stack || '')
  if (!text.replace(/\s/g, '')) return false
  if (text.indexOf('://') > -1) return false
  var lines = text.split('\n')
  for (var i = 0; i < lines.length; i += 1) {
    if (!lines[i].replace(/\s/g, '')) continue
    if (!/(?:^|[@\s(])user-script:/.test(lines[i])) return false
  }
  return true
}
// Chrome's `<anonymous>` frames: eval, extensions, crawlers. Site code always has a URL.
// The first non-`at` line is the error's own header and is skipped.
export function evaluatedScriptOnly(stack) {
  var lines = String(stack || '').split('\n')
  var frames = 0
  for (var i = 0; i < lines.length; i += 1) {
    var line = lines[i]
    if (!line.replace(/\s/g, '')) continue
    if (!/^\s+at\s/.test(line)) {
      if (frames) return false
      continue
    }
    frames += 1
    if (line.indexOf('://') > -1) return false
    if (line.indexOf('<anonymous>') < 0) return false
  }
  return frames > 0
}
