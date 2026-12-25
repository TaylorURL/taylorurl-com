// Picks the frames a report is filed with.
// PageScriptPluginService.js writes this into the page as typed, so only syntax old engines parse goes here.
/* eslint no-empty: ["error", { "allowEmptyCatch": true }], no-unused-vars: ["error", { "caughtErrors": "none" }] */
import { describe } from './ErrorTextUtility.js'

// Console calls carry no stack, so the wrappers capture one; this drops the wrapper frame.
// Found by search, since V8 starts the stack with the error and JSC does not.
export function callerFrames(stack) {
  var lines = String(stack || '').split('\n')
  for (var i = 0; i < lines.length; i += 1) {
    if (lines[i].indexOf('://') > -1) return lines.slice(i + 1).join('\n')
  }
  return ''
}
// React logs caught errors through `console.error`, so the captured frames are React's. If
// the logged error has its own stack, report from that instead.
export function loggedStack(args, captured) {
  for (var i = 0; i < args.length; i += 1) {
    var value = args[i]
    var stack = null
    try {
      stack = value && typeof value === 'object' ? value.stack : null
    } catch (ignored) {}
    if (typeof stack === 'string' && stack) return stack
  }
  return callerFrames(captured)
}
// React reports a recovered render as `Error(..., { cause })`; the useful frames are in the
// cause. At most four deep, skipping any already seen.
export function causeChain(error, stack) {
  var text = String(stack || '')
  var seen = [error]
  var next = error
  for (var depth = 0; depth < 4; depth += 1) {
    try {
      next = next && typeof next === 'object' ? next.cause : null
    } catch (ignored) {
      return text
    }
    if (!next || seen.indexOf(next) > -1) return text
    seen.push(next)
    text += '\nCaused by: ' + describe(next)
  }
  return text
}
