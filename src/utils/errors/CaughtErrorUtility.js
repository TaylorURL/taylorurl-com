// Reports caught errors instead of React's default handler, so a boundary that recovers (like
// LateChrome) can claim one. It waits a microtask, since `componentDidCatch` claims right after.

const claimed = new WeakSet()

/**
 * Marks a caught error as owned by a recovery, which reports it if it gives up.
 * @param {unknown} error - What the boundary caught.
 */
export function claimCaught(error) {
  if (error !== null && typeof error === 'object') claimed.add(error)
}

// So one fault files one report.
const announced = new WeakSet()

function announce(error, info) {
  if (error !== null && typeof error === 'object') {
    if (claimed.has(error)) return
    if (announced.has(error)) return
    announced.add(error)
  }
  // One argument in production: the collector names the failing file from the error's own
  // stack, and extra arguments would change the ticket's identity.
  if (import.meta.env.DEV && info && info.componentStack) {
    console.error(error, info.componentStack)
    return
  }
  console.error(error)
}

/**
 * React's `onCaughtError` root option.
 * @param {unknown} error - What was caught.
 * @param {{ componentStack?: string }} [info] - Where it was caught.
 */
export function onCaughtError(error, info) {
  queueMicrotask(() => announce(error, info))
}

/**
 * React's `onRecoverableError` root option. Reports the wrapped `cause` instead of React's
 * recovery notice, which would otherwise file a second ticket for the same fault.
 * @param {unknown} error - What React recovered from.
 */
export function onRecoverableError(error) {
  queueMicrotask(() => {
    const cause = error !== null && typeof error === 'object' ? error.cause : null
    announce(cause !== null && cause !== undefined ? cause : error)
  })
}
