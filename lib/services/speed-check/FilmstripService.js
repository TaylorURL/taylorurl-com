// The usable mark uses Lighthouse's observed timings, which match the frames; the quoted LCP is a simulated
// phone figure that can land past the last frame. Frames are named by content hash so duplicates share one object.

import { createHash } from 'node:crypto'

const BUCKET = 'outreach-shots'

/** Keeps frames out of searches for captures. */
const FOLDER = 'frames'

const KINDS = { 'image/jpeg': 'jpg', 'image/png': 'png' }

/** A frame is a small capture, and anything past this is not one. */
const FRAME_LIMIT_BYTES = 512 * 1024

/** More frames than Lighthouse records. */
const FRAME_LIMIT = 12

/** Content-named, so cached for a year. */
const CACHE_SECONDS = String(365 * 24 * 60 * 60)

// `observed` is the figure from the frames' own trace; `by` names the simulated figure quoted beside the strip.
// Speed Index is used only when the report has no LCP.
const MARKS = [
  { by: 'largest_contentful_paint', observed: 'observedLargestContentfulPaint' },
  { by: 'speed_index', observed: 'observedSpeedIndex' },
]

/** Lighthouse puts a non-breaking space between a number and its unit. */
const UNIT_SPACE = ' '

function millis(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? Math.round(value)
    : null
}

function decoded(data) {
  if (typeof data !== 'string') return null
  const found = data.match(/^data:(image\/[a-z]+);base64,([A-Za-z0-9+/=]+)$/)
  if (!found || !KINDS[found[1]]) return null
  const bytes = Buffer.from(found[2], 'base64')
  if (!bytes.length || bytes.length > FRAME_LIMIT_BYTES) return null
  return { type: found[1], bytes }
}

/**
 * Width and height read from a PNG or JPEG header, or null when unreadable.
 *
 * @param {Buffer} bytes
 * @param {string} type
 * @returns {{width: number, height: number}|null}
 */
export function frameSize(bytes, type) {
  if (!Buffer.isBuffer(bytes)) return null
  if (type === 'image/png') {
    if (bytes.length < 24 || bytes.toString('ascii', 12, 16) !== 'IHDR') return null
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) }
  }
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null
  // Every segment after the start marker carries its length, so the walk skips image data.
  let at = 2
  while (at + 9 < bytes.length) {
    if (bytes[at] !== 0xff) return null
    const marker = bytes[at + 1]
    const length = bytes.readUInt16BE(at + 2)
    const isFrame = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)
    if (isFrame) return { width: bytes.readUInt16BE(at + 7), height: bytes.readUInt16BE(at + 5) }
    at += 2 + length
  }
  return null
}

/**
 * The filmstrip in a PageSpeed report, or null if none. Frames that are not valid pictures are skipped.
 *
 * @param {object} report A PageSpeed Insights response.
 * @returns {{frames: Array<{at: number, type: string, bytes: Buffer}>,
 *   painted: number|null, usable: number|null, usable_by: string|null}|null}
 */
export function framesOf(report) {
  const audits = report?.lighthouseResult?.audits ?? {}
  const items = audits['screenshot-thumbnails']?.details?.items
  if (!Array.isArray(items)) return null

  const frames = []
  for (const item of items.slice(0, FRAME_LIMIT)) {
    const at = millis(item?.timing)
    const picture = decoded(item?.data)
    if (at === null || !picture) continue
    frames.push({ at, ...picture })
  }
  if (!frames.length) return null
  frames.sort((first, second) => first.at - second.at)

  const observed = audits.metrics?.details?.items?.[0] ?? {}
  const mark = MARKS.find(entry => millis(observed[entry.observed]) !== null)

  return {
    frames,
    painted: millis(observed.observedFirstContentfulPaint),
    usable: mark ? millis(observed[mark.observed]) : null,
    usable_by: mark ? mark.by : null,
  }
}

function framePath(frame) {
  const name = createHash('sha256').update(frame.bytes).digest('hex').slice(0, 40)
  return `${FOLDER}/${name}.${KINDS[frame.type]}`
}

/**
 * Uploads a strip's frames and returns what the row keeps. All or nothing, and never throws:
 * any failed upload returns null so a gap never fakes a skipped second.
 *
 * @param {object} db A service-role client.
 * @param {ReturnType<typeof framesOf>} strip
 * @returns {Promise<object|null>} The value for `speed_checks.filmstrip`.
 */
export async function keepFilmstrip(db, strip) {
  if (!db || !strip?.frames?.length) return null

  try {
    const bucket = db.storage.from(BUCKET)
    const paths = strip.frames.map(framePath)

    const unique = new Map()
    strip.frames.forEach((frame, index) => unique.set(paths[index], frame))
    const answers = await Promise.all(
      [...unique].map(([path, frame]) =>
        bucket.upload(path, frame.bytes, {
          contentType: frame.type,
          cacheControl: CACHE_SECONDS,
          upsert: true,
        })
      )
    )
    const refused = answers.find(answer => answer?.error)
    if (refused) {
      console.error('speed-check: storing frames: %s', refused.error.message)
      return null
    }

    const size = frameSize(strip.frames[0].bytes, strip.frames[0].type)
    return {
      frames: strip.frames.map((frame, index) => ({
        at: frame.at,
        src: bucket.getPublicUrl(paths[index]).data.publicUrl,
      })),
      width: size?.width ?? null,
      height: size?.height ?? null,
      painted: strip.painted ?? null,
      usable: strip.usable ?? null,
      usable_by: strip.usable_by ?? null,
    }
  } catch (cause) {
    console.error('speed-check: storing frames: %s', cause?.message)
    return null
  }
}

/** Formats milliseconds as seconds, like the report does. */
export function frameTime(ms) {
  return `${(ms / 1000).toFixed(1)}${UNIT_SPACE}s`
}

/**
 * The strip as the page draws it, or null if the row has none. Each frame's phase is blank, painting,
 * usable (from the first frame at or after the observed time) or painted when no usable time is known.
 * `phoneAt` is the simulated figure already shown in the metrics list.
 *
 * @param {object|null} stored The row's `filmstrip`.
 * @param {object} [metrics] The row's `audit_raw.metrics`.
 * @returns {object|null}
 */
export function filmstripFor(stored, metrics = {}) {
  const frames = Array.isArray(stored?.frames)
    ? stored.frames.filter(frame => millis(frame?.at) !== null && typeof frame?.src === 'string')
    : []
  if (!frames.length) return null

  const painted = millis(stored.painted)
  const usable = millis(stored.usable)
  const by = MARKS.some(entry => entry.by === stored.usable_by) ? stored.usable_by : null
  const marked = usable === null || !by ? -1 : frames.findIndex(frame => frame.at >= usable)

  const phaseOf = (frame, index) => {
    if (painted !== null && frame.at < painted) return 'blank'
    if (marked === -1) return 'painted'
    return index >= marked ? 'usable' : 'painting'
  }

  return {
    frames: frames.map((frame, index) => ({
      at: frame.at,
      time: frameTime(frame.at),
      src: frame.src,
      phase: phaseOf(frame, index),
      marked: index === marked,
    })),
    width: millis(stored.width) || null,
    height: millis(stored.height) || null,
    mark: marked === -1 ? null : by,
    phoneAt: marked === -1 ? null : (metrics?.[by]?.display ?? null),
  }
}
