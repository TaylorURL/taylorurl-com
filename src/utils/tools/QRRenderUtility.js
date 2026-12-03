/** Quiet margin in modules the spec requires on every side; without it scanners miss the edge. */
const QUIET_MODULES = 4

/**
 * The SVG source for a grid. One path, not one element per module: a version 40 code
 * has 31,329 modules and design tools choke on that many elements.
 * @param {{ size: number, modules: Uint8Array[] }} grid - From `encodeQr`.
 * @param {object} [options]
 * @param {number} [options.scale] - Pixels per module.
 * @param {number} [options.quiet] - Margin in modules.
 * @param {string} [options.dark] - Module colour.
 * @param {string} [options.light] - Ground colour, or 'none' for a clear one.
 * @returns {string} A standalone SVG document.
 */
export function qrSvg(
  grid,
  { scale = 8, quiet = QUIET_MODULES, dark = '#000000', light = '#ffffff' } = {}
) {
  const span = grid.size + quiet * 2
  const side = span * scale

  let path = ''
  for (let row = 0; row < grid.size; row += 1) {
    for (let column = 0; column < grid.size; column += 1) {
      if (grid.modules[row][column]) {
        path += `M${column + quiet} ${row + quiet}h1v1h-1z`
      }
    }
  }

  const ground = light === 'none' ? '' : `<rect width="${span}" height="${span}" fill="${light}"/>`

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${side}" height="${side}"`,
    ` viewBox="0 0 ${span} ${span}" shape-rendering="crispEdges">`,
    ground,
    `<path d="${path}" fill="${dark}"/>`,
    '</svg>',
  ].join('')
}

/**
 * The grid painted onto a canvas. Modules are whole pixels, since half-covered seams
 * confuse scanners.
 * @param {{ size: number, modules: Uint8Array[] }} grid - From `encodeQr`.
 * @param {object} [options]
 * @param {number} [options.width] - Requested width in pixels.
 * @param {number} [options.quiet] - Margin in modules.
 * @param {string} [options.dark] - Module colour.
 * @param {string} [options.light] - Ground colour, or 'none' to leave it clear.
 * @returns {HTMLCanvasElement} A canvas holding the code.
 */
function qrCanvas(
  grid,
  { width = 1024, quiet = QUIET_MODULES, dark = '#000000', light = '#ffffff' } = {}
) {
  const span = grid.size + quiet * 2
  const module = Math.max(1, Math.floor(width / span))
  const side = module * span

  const canvas = document.createElement('canvas')
  canvas.width = side
  canvas.height = side

  const context = canvas.getContext('2d')
  if (light !== 'none') {
    context.fillStyle = light
    context.fillRect(0, 0, side, side)
  }

  context.fillStyle = dark
  for (let row = 0; row < grid.size; row += 1) {
    for (let column = 0; column < grid.size; column += 1) {
      if (grid.modules[row][column]) {
        context.fillRect((column + quiet) * module, (row + quiet) * module, module, module)
      }
    }
  }
  return canvas
}

/** The canvas as a PNG blob. */
export function qrPngBlob(grid, options) {
  return new Promise(resolve => qrCanvas(grid, options).toBlob(resolve, 'image/png'))
}

/** An SVG string as a blob. */

export function qrSvgBlob(grid, options) {
  return new Blob([qrSvg(grid, options)], { type: 'image/svg+xml' })
}
