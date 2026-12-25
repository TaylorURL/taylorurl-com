import { withPage } from './ChromeService.js'

/**
 * Runs in the page. Reads pictures in order and says of each how much `detail` it holds and what
 * share of it, from 0 to 1, has `moved` since the one before.
 */
async function readPictures(...sources) {
  const gap = (a, i, b, j) =>
    Math.max(Math.abs(a[i] - b[j]), Math.abs(a[i + 1] - b[j + 1]), Math.abs(a[i + 2] - b[j + 2]))
  const readings = []
  let before = null
  for (const source of sources) {
    const image = new Image()
    // The decoder reads the real format from the bytes, whatever the label says.
    image.src = `data:image/webp;base64,${source}`
    await image.decode()
    // Quarter size, so a shift in how letter edges are smoothed averages out.
    const canvas = new OffscreenCanvas(image.width / 4, image.height / 4)
    const brush = canvas.getContext('2d', { willReadFrequently: true })
    brush.imageSmoothingQuality = 'high'
    brush.drawImage(image, 0, 0, canvas.width, canvas.height)
    const { data } = brush.getImageData(0, 0, canvas.width, canvas.height)
    let detail = 0
    let moved = 0
    for (let at = 0; at < data.length; at += 4) {
      // Only a hard edge counts, so lettering outweighs the grain of a photo.
      if (at > 0 && gap(data, at, data, at - 4) > 48) detail++
      if (before?.length !== data.length || gap(before, at, data, at) > 24) moved++
    }
    readings.push({ detail, moved: moved / (data.length / 4) })
    before = data
  }
  return readings
}

/** Reads pictures, given as bytes, in a blank tab of `browser`. */
export const readTogether = (browser, pictures) =>
  withPage(browser, page =>
    page.evaluate(readPictures, ...pictures.map(bytes => bytes.toString('base64')))
  )
