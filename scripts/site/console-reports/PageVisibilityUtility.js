export function hideDocument(sandbox, watching) {
  sandbox.document.visibilityState = 'hidden'
  for (const handler of watching.visibilitychange || []) handler({})
}

export function showDocument(sandbox, watching) {
  sandbox.document.visibilityState = 'visible'
  for (const handler of watching.visibilitychange || []) handler({})
}

export function leavePage(sandbox, watching, listeners) {
  hideDocument(sandbox, watching)
  for (const handler of listeners.pagehide || []) handler({})
}

/** An `addEventListener` that keeps each handler under its event, for these moves to call. */
export const registering = handlers => (type, handler) => {
  ;(handlers[type] = handlers[type] || []).push(handler)
}
