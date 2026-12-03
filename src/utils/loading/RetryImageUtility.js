/**
 * Retries critical images at fresh `retry` addresses: a failed <img> never asks again, and a re-set `src`
 * is answered from cache, where vercel.json's /images/ header keeps even a failed answer.
 * settled() in index.html strips `retry` so reports dedupe to the built address.
 */

// The quick rung covers a dropped request; the 5 s rung outlasts the 2-3 s outages seen in practice.
// Exported so capture frames use the same timing.
export const RETRY_WAITS_MS = [350, 5000]
const WAITS_MS = RETRY_WAITS_MS

// Counted per document: the nav and footer marks share one file, so per-element numbering would reuse cached addresses.
let spent = 0

// Fresh per document, so the visit after an outage does not reuse addresses the cache learned to refuse.
const TOKEN = Math.random().toString(36).slice(2, 8)

/**
 * Attempts left, kept on the element as `data-retry`: index.html's capture listener runs before this
 * handler and reads it to decide whether a failure is still recovering, so it must be in the markup.
 */
export const RETRY_ATTEMPTS = WAITS_MS.length

/**
 * Props for a critical image, so the attribute and its handlers are always wired together.
 * @returns {{ 'data-retry': string, onError: (event: { currentTarget: HTMLImageElement }) => void }}
 */
export function retryable() {
  return { 'data-retry': String(RETRY_ATTEMPTS), onError: retryImage, onLoad: restoreImage }
}

/**
 * Resets the budget once a picture draws, so a later failure of a recovered image gets every attempt again.
 * @param {{ currentTarget: HTMLImageElement }} event - The load that landed.
 */
export function restoreImage(event) {
  const image = event && event.currentTarget
  if (!image || !image.naturalWidth) return
  if (image.getAttribute('data-retry') === String(RETRY_ATTEMPTS)) return
  image.setAttribute('data-retry', String(RETRY_ATTEMPTS))
}

/**
 * One retry, run from the element's `error` event.
 * @param {{ currentTarget: HTMLImageElement }} event - The failed load.
 */
export function retryImage(event) {
  const image = event && event.currentTarget
  if (!image || typeof window === 'undefined') return

  // No attribute: the ladder is spent and the failure already filed.
  const left = Number(image.getAttribute('data-retry') || 0)
  if (!(left > 0)) return

  const waitMs = WAITS_MS[WAITS_MS.length - left] ?? WAITS_MS[WAITS_MS.length - 1]

  // Removed, not set to "0": the reporter tests presence, and the last failure must be filed.
  if (left > 1) image.setAttribute('data-retry', String(left - 1))
  else image.removeAttribute('data-retry')

  spent += 1
  const token = `${spent}.${TOKEN}`

  const address = retried(image.src, token)
  if (!address) return

  // With width descriptors the browser ignores `src`, so the srcset entries must carry the marker too.
  const cuts = image.getAttribute('srcset')
  const retriedCuts = cuts ? retriedSet(cuts, token) : ''

  window.setTimeout(() => {
    // A srcset that will not parse is dropped so `src` governs and the retry is a real request.
    if (cuts) {
      if (retriedCuts) image.setAttribute('srcset', retriedCuts)
      else image.removeAttribute('srcset')
    }
    image.src = address
  }, waitMs)
}

/**
 * One address carrying this rung's marker, or null where it is not an address.
 *
 * @param {string} value
 * @param {string} token
 */
function retried(value, token) {
  if (!value) return null
  try {
    const address = new URL(value, window.location.href)
    address.searchParams.set('retry', token)
    return address.href
  } catch {
    return null
  }
}

/**
 * Adds the marker to every srcset entry, keeping each descriptor the browser picks by.
 * @param {string} value
 * @param {string} token
 */
function retriedSet(value, token) {
  return value
    .split(',')
    .map(cut => {
      const parts = cut.trim().split(/\s+/)
      const address = retried(parts[0], token)
      return address ? [address].concat(parts.slice(1)).join(' ') : null
    })
    .filter(Boolean)
    .join(', ')
}

/**
 * Restores a hidden-then-shown picture's budget and points it back at its own address. Nav covers stay
 * mounted after their sheet closes, so a spent ladder would otherwise leave them blank for the visit.
 * A picture that has drawn is left alone.
 * @param {HTMLImageElement | null | undefined} image - The picture being shown again.
 * @param {string} address - The address the markup draws it from.
 */
export function refreshImage(image, address) {
  if (!image || !address) return
  if (image.naturalWidth) return
  image.setAttribute('data-retry', String(RETRY_ATTEMPTS))
  if (image.getAttribute('src') === address) return
  image.src = address
}
