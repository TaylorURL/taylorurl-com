// Turns whatever was thrown or logged into the text a report carries.
// PageScriptPluginService.js writes this into the page as typed, so only syntax old engines parse goes here.
/* eslint no-empty: ["error", { "allowEmptyCatch": true }], no-unused-vars: ["error", { "caughtErrors": "none" }] */

// Read by name: DOM events and host objects keep these on the prototype, out of JSON.
var detailFields = ['name', 'type', 'message', 'code', 'status', 'filename', 'lineno', 'colno']
function detailOf(value) {
  var parts = []
  for (var i = 0; i < detailFields.length; i += 1) {
    var key = detailFields[i]
    var field
    try {
      field = value[key]
    } catch (ignored) {
      continue
    }
    if (field === null || field === undefined || field === '') continue
    if (typeof field === 'object' || typeof field === 'function') continue
    parts.push(key + ': ' + String(field))
  }
  var target = value.target
  if (target && target.tagName) {
    parts.push(
      'target: ' +
        String(target.tagName).toLowerCase() +
        ' ' +
        String(target.src || target.href || '')
    )
  }
  return parts.join(', ')
}
// Safari's `stack` has frames only, no "name: message" line, so the head is added back when
// missing. Without it, Safari reports would show only an address.
function headed(value) {
  var stack = String(value.stack)
  var name = ''
  var message = ''
  try {
    name = value.name === null || value.name === undefined ? '' : String(value.name)
  } catch (ignored) {}
  try {
    message = value.message === null || value.message === undefined ? '' : String(value.message)
  } catch (ignored) {}
  var head = name && message ? name + ': ' + message : name || message
  if (!head || stack.indexOf(head) === 0) return stack
  return head + '\n' + stack
}
// Turns any thrown or logged value into readable text. The type name is always kept.
export function describe(value) {
  if (value === null) return 'null'
  if (value === undefined) return 'undefined'
  if (typeof value === 'function') return 'function ' + (value.name || 'anonymous')
  if (typeof value !== 'object') return String(value)
  if (value.stack) return headed(value)
  // A rejection or error event wraps the failure one level down.
  if (value.reason && value.reason !== value) return describe(value.reason)
  if (value.error && value.error !== value) return describe(value.error)
  var label = 'Object'
  try {
    label =
      (value.constructor && value.constructor.name) ||
      Object.prototype.toString.call(value).slice(8, -1)
  } catch (ignored) {}
  var detail = detailOf(value)
  if (!detail) {
    try {
      var json = JSON.stringify(value)
      if (json && json !== '{}' && json !== '[]') detail = json
    } catch (ignored) {}
  }
  return detail ? label + ' (' + detail + ')' : label
}
