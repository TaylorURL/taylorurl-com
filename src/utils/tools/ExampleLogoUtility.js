const FACE = "700 58px 'Radio Canada Big'"

// Colour, then x y w h for each square-cornered piece, on a grid of 46 by 41.
const PIECES = [
  ['#5a3b27', [20, 20, 5, 9, 25, 24, 7, 2]],
  ['#1f4f36', [12, 3, 20, 3, 8, 6, 30, 3, 5, 9, 36, 6, 9, 15, 30, 3, 13, 18, 8, 2, 30, 18, 6, 2]],
  ['#34764c', [14, 5, 10, 2, 10, 9, 12, 2, 27, 8, 9, 2, 15, 13, 8, 2, 31, 13, 7, 2]],
  ['#1f4f36', [3, 29, 40, 9]],
]

/**
 * A made-up tree service's logo on a white box, the way logos usually arrive.
 * @returns {Promise<HTMLCanvasElement>}
 */
export async function exampleLogo() {
  await document.fonts.load(FACE).catch(() => {})
  const step = 16
  const canvas = document.createElement('canvas')
  canvas.width = 46 * step
  canvas.height = 41 * step
  const context = canvas.getContext('2d')
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  for (const [colour, at] of PIECES) {
    context.fillStyle = colour
    for (let i = 0; i < at.length; i += 4) {
      context.fillRect(at[i] * step, at[i + 1] * step, at[i + 2] * step, at[i + 3] * step)
    }
  }
  context.fillStyle = '#ffffff'
  context.font = `${FACE}, sans-serif`
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText('Your Tree Service', canvas.width / 2, 33.7 * step, 36 * step)
  return canvas
}
