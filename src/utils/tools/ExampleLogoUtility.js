const FACE = "700 58px 'Radio Canada Big'"
const GREEN = '#1f5c3d'
const LEAF = '#3c8a5a'
const BROWN = '#5a3b27'

// Each circle of the crown as x, y and radius.
const CROWN = [
  [368, 130, 108],
  [262, 190, 92],
  [474, 190, 92],
  [316, 258, 84],
  [420, 258, 84],
]
const HIGHLIGHTS = [
  [336, 112, 52],
  [246, 178, 40],
  [448, 176, 40],
]

const circles = (context, colour, all) => {
  context.fillStyle = colour
  for (const [x, y, radius] of all) {
    context.beginPath()
    context.arc(x, y, radius, 0, Math.PI * 2)
    context.fill()
  }
}

const trunk = context => {
  context.fillStyle = BROWN
  context.beginPath()
  context.moveTo(346, 300)
  context.quadraticCurveTo(350, 420, 306, 468)
  context.lineTo(430, 468)
  context.quadraticCurveTo(386, 420, 390, 300)
  context.fill()
}

/**
 * A made-up tree service's logo on a white box, the way logos usually arrive.
 * @returns {Promise<HTMLCanvasElement>}
 */
export async function exampleLogo() {
  await document.fonts.load(FACE).catch(() => {})
  const canvas = document.createElement('canvas')
  canvas.width = 736
  canvas.height = 656
  const context = canvas.getContext('2d')
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  trunk(context)
  circles(context, GREEN, CROWN)
  circles(context, LEAF, HIGHLIGHTS)
  context.fillStyle = GREEN
  context.fillRect(48, 468, 640, 140)
  context.fillStyle = '#ffffff'
  context.font = `${FACE}, sans-serif`
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText('Your Tree Service', canvas.width / 2, 540, 576)
  return canvas
}
