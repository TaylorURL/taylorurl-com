export const NOT_AN_IMAGE =
  'That file could not be opened as an image. Try a PNG, JPG or WebP export of the logo.'

/** An image element from a file, and the pixels behind it. */
export function readImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(url)
      resolve(image)
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error(NOT_AN_IMAGE))
    }
    image.src = url
  })
}

/** The image as pixels, no larger than `edge` on its longest side. */
export function pixelsOf(image, edge) {
  const scale = edge ? Math.min(1, edge / Math.max(image.width, image.height)) : 1
  const width = Math.max(1, Math.round(image.width * scale))
  const height = Math.max(1, Math.round(image.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d', { willReadFrequently: true })
  context.drawImage(image, 0, 0, width, height)
  return context.getImageData(0, 0, width, height)
}

/** Pixels back to a PNG. */
export function toPng({ data, width, height }) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d').putImageData(new ImageData(data, width, height), 0, 0)
  return new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
}
