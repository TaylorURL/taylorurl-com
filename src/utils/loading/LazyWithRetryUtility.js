import { lazy } from 'react'
import { wait } from '@lib/utils/time/WaitUtility.js'
import { claimCaught } from '@utils/errors/CaughtErrorUtility'
import { markReloaded, recentlyReloaded } from '@utils/loading/ReloadGuardUtility'

const DEFAULT_RETRIES = 2
const DEFAULT_DELAY_MS = 350

// One late attempt after the quick pair: real outages last 2-3 s, and the quick pair is spent within ~1 s.
const DEFAULT_WAITS = 1
const WAIT_MS = 5000

// Counted per document, not per pass: the module map caches a rejection per address, so a reused number sends nothing.
let spent = 0

// Fresh per document: 404s under /assets/ are cached immutable for a year, so retry addresses
// reused across documents would be answered from cache without reaching the server.
const TOKEN = Math.random().toString(36).slice(2, 8)

// Cap on attempts given back for the document leaving, so repeated hide/show still reaches a verdict.
const FORGIVEN = 2

// Firefox and Safari word the error differently and may name no address, so nothing depends on a match.
const MODULE_URL = /\bhttps?:\/\/[^\s'")]+\.m?js\b/i

/**
 * A body that will not parse fails the same at any address and in any document, so no recovery helps.
 * @param {unknown} error - What the failed import threw.
 * @returns {boolean} True where the chunk's body could not be parsed.
 */
function parseFailure(error) {
  return Boolean(error) && error.name === 'SyntaxError'
}

/**
 * Re-imports the chunk under a new query string: the module map keeps a failed URL's rejection forever,
 * so importing the same specifier again sends nothing. The hashed asset ignores the query.
 * @param {unknown} error - What the failed import threw.
 * @returns {Promise<unknown>|null} The retried import, or null if the error named no address.
 */
function refetch(error) {
  const found = MODULE_URL.exec(String((error && error.message) || ''))
  if (!found) return null
  const address = new URL(found[0])
  spent += 1
  // One parameter: settled() in index.html drops `retry` whole so every report dedupes to the built address.
  address.searchParams.set('retry', `${spent}.${TOKEN}`)
  return import(/* @vite-ignore */ address.href)
}

/**
 * Departure count kept by the page's reporter (pagehide or hidden). No reporter reads as 0.
 * @returns {number} The departure count, or 0 where nothing is counting.
 */
function departures() {
  const reporter = typeof window === 'undefined' ? null : window.__reporter
  return reporter && typeof reporter.left === 'function' ? reporter.left() : 0
}

/**
 * Whether the document is hidden or leaving. visibilityState alone misses a tab closed or a renderer
 * destroyed, which fire pagehide while still `visible`.
 * @returns {boolean} True while the document is hidden or leaving.
 */
function away() {
  const reporter = typeof window === 'undefined' ? null : window.__reporter
  if (!reporter) return false
  if (typeof reporter.away === 'function' && reporter.away()) return true
  return Boolean(typeof reporter.leaving === 'function' && reporter.leaving())
}

/**
 * Settles once the document is on screen. Never settles for a document being torn down, so nothing
 * is thrown at a reader who has left.
 * @returns {Promise<void>} Resolved once the document is visible again.
 */
function onScreen() {
  if (typeof document === 'undefined' || !away()) return Promise.resolve()
  return new Promise(resolve => {
    function back() {
      if (away()) return
      document.removeEventListener('visibilitychange', back)
      window.removeEventListener('pageshow', back)
      resolve()
    }
    document.addEventListener('visibilitychange', back)
    window.addEventListener('pageshow', back)
  })
}

/**
 * The entry's file name, standing in for the whole build.
 * @returns {string} The entry's file name, or '' where there is no document to read it off.
 */
function entryName() {
  if (typeof document === 'undefined' || typeof document.querySelector !== 'function') return ''
  // The prerender inlines the boot module, so the entry is usually named only by its modulepreload.
  const tag =
    document.querySelector('script[type="module"][src]') ||
    document.querySelector('link[rel="modulepreload"][href]')
  const address = tag && (tag.src || tag.href)
  if (!address) return ''
  try {
    return new URL(address, location.href).pathname.split('/').pop() || ''
  } catch {
    return ''
  }
}

/**
 * Whether a newer deploy has replaced this document's build: the old build's hashed files stop being
 * served the instant the alias flips, so retrying cannot help. Any unclear answer reads as false.
 * @returns {Promise<boolean>} True only where the served document no longer names this document's entry.
 */
async function superseded() {
  const entry = entryName()
  if (!entry || typeof fetch !== 'function' || typeof location === 'undefined') return false
  try {
    const address = new URL(location.pathname, location.href)
    address.searchParams.set('build', `${spent}.${TOKEN}`)
    const answer = await fetch(address.href, { cache: 'no-store' })
    if (!answer.ok) return false
    const served = await answer.text()
    return Boolean(served) && !served.includes(entry)
  } catch {
    return false
  }
}

/**
 * Reloads into the newer build. Callers opt in with `renews`, since reloading for a decorative chunk
 * throws away the reader's page. Shares the boundary's reload guard; once spent, throws so the boundary
 * draws an actionable screen instead of a fallback that never settles.
 * @param {unknown} reason - What the pass died of, thrown where no reload is left to take.
 * @returns {Promise<never>} A promise that never settles, where a reload is on its way.
 */
function renew(reason) {
  if (typeof window === 'undefined' || recentlyReloaded()) throw reason
  markReloaded()
  window.location.reload()
  return new Promise(() => {})
}

/**
 * Preloads a chunk ahead of the press that needs it. Failures are swallowed so a hover never files
 * an unhandled rejection; the press reports it instead.
 * @param {() => Promise<unknown>} factory - The dynamic import to start now.
 */
export function warm(factory) {
  factory().catch(() => {})
}

/**
 * `React.lazy` that retries a failed chunk at fresh addresses (350 ms, 700 ms, then `waitMs`), then
 * re-throws for the surrounding boundary.
 * @param {() => Promise<{ default: React.ComponentType }>} factory - Dynamic import of a module with a default component.
 * @param {{ retries?: number, delayMs?: number, waits?: number, waitMs?: number, after?: unknown, renews?: boolean }} [options] -
 *   `after` is an earlier pass's error (or a function returning one); given one, the plain address is skipped.
 *   `renews` false means a superseded build is left alone instead of reloading.
 * @returns {React.LazyExoticComponent} A lazy component with retry built in.
 */
export function lazyWithRetry(
  factory,
  {
    retries = DEFAULT_RETRIES,
    delayMs = DEFAULT_DELAY_MS,
    waits = DEFAULT_WAITS,
    waitMs = WAIT_MS,
    after = null,
    renews = true,
  } = {}
) {
  return lazy(async () => {
    let lastError = typeof after === 'function' ? after() : after
    let forgiven = 0
    // Once per pass: a superseded build stays superseded.
    let checked = false
    // pagehide fires before visibilityState turns, so a departure since the pass opened also counts as leaving.
    const opened = departures()
    const last = retries + waits
    for (let attempt = 0; attempt <= last; attempt++) {
      const left = departures()
      const startedAway = away()
      try {
        // The first attempt uses the factory so the build's own address and preload are used.
        if (attempt === 0 && !lastError) return await factory()
        const again = refetch(lastError)
        if (!again) return await factory()
        return await again
      } catch (error) {
        lastError = error
        // A parse error fails the same everywhere: retrying sends nothing and reloading loops. Checked before
        // the teardown test because a torn-down request never reads as a SyntaxError.
        if (parseFailure(error)) throw error
        // A fetch torn down with a leaving document throws the same error as a missing chunk, so the attempt
        // is given back and the pass waits for the document to return.
        if (
          forgiven < FORGIVEN &&
          (startedAway || away() || departures() !== left || departures() !== opened)
        ) {
          forgiven += 1
          attempt -= 1
          await onScreen()
          continue
        }
        // A replaced build is not an outage, so it is checked once before spending the remaining attempts.
        // Skipped where `renews` is false, since the probe only decides whether to reload.
        if (renews && !checked) {
          checked = true
          if (await superseded()) return renew(error)
        }
        if (attempt < last) await wait(attempt < retries ? delayMs * (attempt + 1) : waitMs)
      }
    }
    // A missing chunk from a replaced build is expected after a deploy, so a non-renewing piece claims it
    // as caught instead of filing a fault that can never recur.
    if (!renews && !checked && (await superseded())) claimCaught(lastError)
    throw lastError
  })
}
