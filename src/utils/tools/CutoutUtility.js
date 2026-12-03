// Runs in the browser on purpose: logos sit on flat ground, so arithmetic is enough and no artwork leaves the device.
// Edge pixels get partial opacity with the background unmixed, or a grey halo shows on dark grounds.

export const REACHES = [
  {
    id: 'outside',
    label: 'Around the Outside',
    hint: 'Keeps white inside the logo. Right for badges and seals.',
  },
  {
    id: 'everywhere',
    label: 'Everywhere It Appears',
    hint: 'Clears every matching pixel. Right for flat wordmarks.',
  },
]

const channels = (data, at) => [data[at], data[at + 1], data[at + 2]]

// Straight RGB distance, 0 to 1: the same scale the tolerance slider uses.
function apart([r1, g1, b1], [r2, g2, b2]) {
  const dr = r1 - r2
  const dg = g1 - g2
  const db = b1 - b2
  return Math.sqrt(dr * dr + dg * dg + db * db) / 441.6729559300637
}

// Commonest border colour, not the corner pixel: a corner can catch a stray mark or a rounded crop.
export function backgroundOf({ data, width, height }) {
  const tally = new Map()
  const count = (x, y) => {
    const at = (y * width + x) * 4
    if (data[at + 3] < 128) return
    // Binned, so a gradient or a scan's noise still lands in one bucket.
    const key =
      (Math.round(data[at] / 8) << 16) |
      (Math.round(data[at + 1] / 8) << 8) |
      Math.round(data[at + 2] / 8)
    tally.set(key, (tally.get(key) || 0) + 1)
  }

  for (let x = 0; x < width; x += 1) {
    count(x, 0)
    count(x, height - 1)
  }
  for (let y = 0; y < height; y += 1) {
    count(0, y)
    count(width - 1, y)
  }

  let best = null
  let seen = 0
  for (const [key, times] of tally) {
    if (times > seen) {
      seen = times
      best = key
    }
  }
  if (best === null) return [255, 255, 255]
  // Clamped: rounded bins would otherwise hand white back as 256.
  const channel = bin => Math.min(255, bin * 8)
  return [channel((best >> 16) & 0xff), channel((best >> 8) & 0xff), channel(best & 0xff)]
}

// Explicit stack, not recursion: a large image would overflow the call stack.
function reachable({ data, width, height }, background, near) {
  const open = new Uint8Array(width * height)
  const stack = []

  const consider = index => {
    if (open[index]) return
    const at = index * 4
    if (!near(channels(data, at))) return
    open[index] = 1
    stack.push(index)
  }

  for (let x = 0; x < width; x += 1) {
    consider(x)
    consider((height - 1) * width + x)
  }
  for (let y = 0; y < height; y += 1) {
    consider(y * width)
    consider(y * width + width - 1)
  }

  while (stack.length) {
    const index = stack.pop()
    const x = index % width
    const y = (index - x) / width
    if (x > 0) consider(index - 1)
    if (x < width - 1) consider(index + 1)
    if (y > 0) consider(index - width)
    if (y < height - 1) consider(index + width)
  }
  return open
}

/**
 * Lift the background out of an image.
 * @param {{ data: Uint8ClampedArray, width: number, height: number }} image
 * @param {object} [options]
 * @param {number[]} [options.background] - The colour to remove. Read off the
 *   border when it is not given.
 * @param {number} [options.tolerance] - How far from that colour still counts
 *   as background, 0 to 1.
 * @param {number} [options.softness] - How wide the band is between fully gone
 *   and fully kept, 0 to 1. The band is what carries an antialiased edge.
 * @param {string} [options.reach] - `outside` or `everywhere`.
 * @param {boolean} [options.unmix] - Take the background's own contribution
 *   back out of a part-covered pixel's colour, which is what removes the halo.
 * @returns {{ data: Uint8ClampedArray, width: number, height: number }} A new image.
 */
export function cutout(image, options = {}) {
  const {
    background = backgroundOf(image),
    tolerance = 0.12,
    softness = 0.06,
    reach = 'outside',
    unmix = true,
  } = options

  const { data, width, height } = image
  const out = new Uint8ClampedArray(data)

  const gone = tolerance
  const kept = tolerance + Math.max(softness, 0.0001)
  const near = colour => apart(colour, background) <= kept

  const open = reach === 'outside' ? reachable(image, background, near) : null

  for (let index = 0; index < width * height; index += 1) {
    const at = index * 4
    if (open && !open[index]) continue

    const distance = apart(channels(data, at), background)
    if (distance >= kept) continue

    const alpha = distance <= gone ? 0 : (distance - gone) / (kept - gone)
    const existing = data[at + 3] / 255
    out[at + 3] = Math.round(alpha * existing * 255)

    // Unmixing divides by cover, so nearly clear pixels would get wild colours; below a floor only alpha is written.
    if (unmix && alpha > 0.15) {
      for (let channel = 0; channel < 3; channel += 1) {
        out[at + channel] = Math.round(
          (data[at + channel] - (1 - alpha) * background[channel]) / alpha
        )
      }
    }
  }

  return { data: out, width, height }
}

/** The same shape in one colour, keeping alpha so edges stay smooth. */
export function monochrome({ data, width, height }, [r, g, b]) {
  const out = new Uint8ClampedArray(data)
  for (let at = 0; at < out.length; at += 4) {
    out[at] = r
    out[at + 1] = g
    out[at + 2] = b
  }
  return { data: out, width, height }
}

/** The image laid over a solid colour, for wherever transparency is refused. */
export function flatten({ data, width, height }, [r, g, b]) {
  const out = new Uint8ClampedArray(data)
  for (let at = 0; at < out.length; at += 4) {
    const alpha = data[at + 3] / 255
    out[at] = Math.round(data[at] * alpha + r * (1 - alpha))
    out[at + 1] = Math.round(data[at + 1] * alpha + g * (1 - alpha))
    out[at + 2] = Math.round(data[at + 2] * alpha + b * (1 - alpha))
    out[at + 3] = 255
  }
  return { data: out, width, height }
}

/** The image cropped to its drawn pixels; fully transparent rows and columns come off. */
export function trim({ data, width, height }, threshold = 8) {
  let top = height
  let left = width
  let right = -1
  let bottom = -1

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (data[(y * width + x) * 4 + 3] > threshold) {
        if (y < top) top = y
        if (y > bottom) bottom = y
        if (x < left) left = x
        if (x > right) right = x
      }
    }
  }

  if (bottom < 0) return { data: new Uint8ClampedArray(data), width, height }

  const cropWidth = right - left + 1
  const cropHeight = bottom - top + 1
  const out = new Uint8ClampedArray(cropWidth * cropHeight * 4)
  for (let y = 0; y < cropHeight; y += 1) {
    const from = ((top + y) * width + left) * 4
    out.set(data.subarray(from, from + cropWidth * 4), y * cropWidth * 4)
  }
  return { data: out, width: cropWidth, height: cropHeight }
}

/** Share of the image the cutout kept; a very low or high share signals a bad cutout. */

export function coverage({ data }) {
  let kept = 0
  for (let at = 3; at < data.length; at += 4) if (data[at] > 8) kept += 1
  return kept / (data.length / 4)
}
