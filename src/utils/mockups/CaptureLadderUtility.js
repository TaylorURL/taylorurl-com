import { useCallback, useEffect, useRef, useState } from 'react'
import {
  portfolioPreviewSrc,
  portfolioScreenshotServiceUrl,
} from '@constants/portfolio/PortfolioConstants'
import { RETRY_WAITS_MS } from '@utils/loading/RetryImageUtility'

/** One retry ladder shared by every client capture frame, so the frames cannot drift apart. */

// The markup's ask plus one per wait. Retrying the site's 30 KB file beats falling to the screenshot
// service, which renders on demand behind a 10 s wait.
export const CAPTURE_ASKS = RETRY_WAITS_MS.length + 1

// Same waits as retryImage, so the long wait outlasts a 2-3 s stall.
const captureWait = attempt => RETRY_WAITS_MS[attempt] ?? RETRY_WAITS_MS[RETRY_WAITS_MS.length - 1]

// Counted per document: the home rail shows each project twice, and two frames at one address make one request.
let spent = 0

/**
 * Address for a rung: the committed WebP, then the WebP with `?retry=` (a failed image is cached
 * against its URL, so reusing `src` sends nothing), then a live thum.io render.
 * @param {object} project Entry from `@constants/portfolio/PortfolioConstants`.
 * @param {'desktop' | 'phone'} device Which capture.
 * @param {number} attempt Which rung, counting the markup's ask as nought.
 * @param {number} number The document's retry count this rung was handed.
 * @returns {string} The address to ask at.
 */
export function captureSource(project, device, attempt, number) {
  if (attempt >= CAPTURE_ASKS) return portfolioScreenshotServiceUrl(project, device)
  const address = portfolioPreviewSrc(project, device)
  return attempt === 0 ? address : `${address}?retry=${number}`
}

/**
 * @param {object} project Entry from `@constants/portfolio/PortfolioConstants`.
 * @param {'desktop' | 'phone'} device Which capture the frame shows.
 * @returns {{
 *   attempt: number,
 *   source: string | null,
 *   loaded: boolean,
 *   image: object,
 * }} `source` is null once there is nothing left to ask for, which is where a
 *   frame draws its own answer instead. `image` is spread onto the `<img>`, and
 *   the caller keys the element on `attempt`.
 */
export function useCaptureLadder(project, device) {
  const [loaded, setLoaded] = useState(false)
  const [attempt, setAttempt] = useState(0)
  // Retry number for the next address, taken from the document's count only when a retry is needed.
  const number = useRef(0)
  const waiting = useRef(null)

  const source =
    attempt > CAPTURE_ASKS ? null : captureSource(project, device, attempt, number.current)

  // The screenshot service is a dependency: `data-probe` tells the head reporter to hold its failure
  // instead of filing it. The site's own rungs still report a real loss.
  const asking = attempt >= CAPTURE_ASKS

  // Attempts left on the site's own file, as `data-retry`. Dropped before the last own-file ask so a
  // capture that is really gone is filed rather than held.
  const left = asking ? 0 : CAPTURE_ASKS - 1 - attempt

  useEffect(() => () => clearTimeout(waiting.current), [])

  // Waits between own-file asks, moves on at once after the last. Rebuilt only when the attempt changes,
  // so one lost capture is counted once.
  const give = useCallback(() => {
    if (attempt >= CAPTURE_ASKS - 1) {
      setAttempt(attempt + 1)
      return
    }
    spent += 1
    number.current = spent
    waiting.current = setTimeout(() => setAttempt(attempt + 1), captureWait(attempt))
  }, [attempt])

  // Prerendered images can load or fail before React attaches handlers, so the element is read at mount.
  // Stable callback plus an image keyed on attempt keeps one failure from being counted twice.
  const readSettledImage = useCallback(
    node => {
      if (!node || !node.complete) return
      if (node.naturalWidth > 0) setLoaded(true)
      else give()
    },
    [give]
  )

  return {
    attempt,
    source,
    loaded,
    image: {
      ref: readSettledImage,
      src: source,
      ...(asking ? { 'data-probe': '' } : null),
      ...(left > 0 ? { 'data-retry': String(left) } : null),
      decoding: 'async',
      onLoad: () => setLoaded(true),
      onError: give,
    },
  }
}
