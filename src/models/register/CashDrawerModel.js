import {
  artwork,
  assembly,
  block,
  disc,
  fillRound,
  write,
} from '@utils/register/RegisterPartUtility'
import { turned } from '@utils/register/RegisterShapeUtility'

const COMPARTMENT = 7.52
const FIRST_X = -15.04
const INK = '#2c4a34'
// Where the lettering is in the logo's square picture: x, y, width, height.
const LETTERING = [29, 158, 326, 96]
const LOGO_SIZE = [9, 2.6]

// Each compartment, left to right: the bill in it and how tall its stack stands.
const BILLS = [
  { worth: '20', height: 1.8 },
  { worth: '10', height: 2.6 },
  { worth: '5', height: 2.2 },
  { worth: '1', height: 3 },
  { worth: '1', height: 1.4 },
]
const COIN_SPOTS = [
  [-1.6, 11],
  [1.5, 11.2],
  [-0.1, 13.4],
  [-1.5, 15.9],
  [1.6, 15.7],
]

function billFace(worth) {
  return (pen, width, height) => {
    fillRound(pen, [0, 0, width, height], 0.1, '#d3dfce')
    pen.strokeStyle = '#47614a'
    pen.lineWidth = 0.05
    // Fine crossing waves, the way printed money is engraved.
    for (let n = 0; n < 24; n++) {
      pen.beginPath()
      for (let y = 0.8; y <= height - 0.8; y += 0.3) {
        const x = width / 2 + Math.sin(y * 0.9 + n * 0.55) * (0.5 + (n % 6) * 0.36)
        pen[y === 0.8 ? 'moveTo' : 'lineTo'](x, y)
      }
      pen.globalAlpha = 0.5
      pen.stroke()
    }
    pen.globalAlpha = 1
    pen.lineWidth = 0.16
    pen.strokeRect(0.4, 0.4, width - 0.8, height - 0.8)
    pen.lineWidth = 0.06
    pen.strokeRect(0.66, 0.66, width - 1.32, height - 1.32)
    pen.beginPath()
    pen.ellipse(width / 2, height / 2, 1.75, 2.6, 0, 0, Math.PI * 2)
    pen.fillStyle = '#b3c8af'
    pen.fill()
    pen.lineWidth = 0.14
    pen.stroke()
    const look = { size: 1.9, color: INK, weight: 700 }
    write(pen, worth, width / 2, height / 2, look)
    for (const y of [2, height - 2]) {
      fillRound(pen, [width / 2 - 1.5, y - 1.05, 3, 2.1], 0.3, '#d3dfce')
      write(pen, worth, width / 2, y, look)
    }
  }
}

function billStack({ worth, height }, index, paint) {
  const x = FIRST_X + index * COMPARTMENT
  const face = artwork([6, 19.8], billFace(worth), [x, 2.93 + height, -3.4])
  face.rotation.x = -Math.PI / 2
  const clip = block([1.5, 0.35, 9], 0.15, paint.steel, [x, 3.3 + height, -8])
  clip.rotation.x = 0.03
  // Nudged by small fixed amounts, so the stack looks handled and draws the same every time.
  const bills = Array.from({ length: 5 }, (_, n) =>
    block([6.1, height / 5 - 0.05, 20], 0.08, paint.bill, [
      x + Math.sin(index * 7 + n * 3) * 0.12,
      2.9 + ((n + 0.5) * height) / 5,
      -3.4 + Math.cos(index * 3 + n * 5) * 0.2,
    ])
  )
  return [...bills, face, clip]
}

function coinPiles(index, paint) {
  const x = FIRST_X + index * COMPARTMENT
  return COIN_SPOTS.flatMap(([dx, z], spot) =>
    Array.from({ length: 2 + ((index * 3 + spot * 2) % 5) }, (_, n) =>
      coin(index % 2 ? paint.steel : paint.brass, [
        x + dx + Math.sin(n * 5 + spot) * 0.08,
        2.95 + n * 0.33,
        z,
      ])
    )
  )
}

/** A coin with its rim raised above its face. */
function coin(metal, at) {
  return turned(
    [
      [0, 0.09],
      [0.55, 0.09],
      [0.62, 0.13],
      [0.7, 0.09],
      [1.1, 0.09],
      [1.16, 0.15],
      [1.28, 0.15],
      [1.32, 0.11],
      [1.32, -0.15],
    ],
    metal,
    at,
    32
  )
}

function lock(paint) {
  const ring = turned(
    [
      [0.95, 0.3],
      [1.05, 0.42],
      [1.3, 0.42],
      [1.45, 0.25],
      [1.45, -0.3],
    ],
    paint.steel,
    [14.5, 6.1, 20.7]
  )
  const barrel = disc(1, 0.5, paint.steel, [14.5, 6.1, 20.72])
  ring.rotation.x = barrel.rotation.x = Math.PI / 2
  return [ring, barrel, block([0.28, 1.1, 0.3], 0.1, paint.dark, [14.5, 6.1, 20.95])]
}

function handle(paint) {
  const posts = [-5.4, 5.4].map(x => {
    const post = disc(0.55, 1.6, paint.steel, [x, 7.2, 21])
    post.rotation.x = Math.PI / 2
    return post
  })
  return [block([14, 1.3, 1.1], 0.54, paint.steel, [0, 7.2, 22]), ...posts]
}

/**
 * The cash drawer, with bills at the back and coins at the front. It slides out along z. `badge`
 * prints the studio's logo on its front.
 */
export function cashDrawer(paint) {
  const logo = artwork(LOGO_SIZE, () => {}, [-13, 6.1, 20.53], { density: 90 })
  const walls = [1, 2, 3, 4].map(n =>
    block([0.5, 5, 33], 0.2, paint.dark, [-18.8 + n * COMPARTMENT, 4.9, 2])
  )
  const drawer = assembly(
    block([39.4, 8.6, 1.8], 0.5, paint.white, [0, 6.1, 19.6]),
    block([38.2, 6.4, 0.6], 0.2, paint.dark, [0, 5.3, 18.5]),
    block([38, 0.8, 34], 0.2, paint.dark, [0, 2.4, 2]),
    block([0.8, 6, 34], 0.2, paint.dark, [-18.8, 5, 2]),
    block([0.8, 6, 34], 0.2, paint.dark, [18.8, 5, 2]),
    block([0.3, 1.3, 35], 0.1, paint.steel, [-19.3, 4.6, 1.5]),
    block([0.3, 1.3, 35], 0.1, paint.steel, [19.3, 4.6, 1.5]),
    block([38, 6, 0.8], 0.2, paint.dark, [0, 5, -14.8]),
    block([37.4, 5, 0.6], 0.2, paint.dark, [0, 4.9, 8.6]),
    ...handle(paint),
    ...lock(paint),
    logo,
    ...walls,
    ...BILLS.flatMap((bill, index) => [
      ...billStack(bill, index, paint),
      ...coinPiles(index, paint),
    ])
  )
  return {
    drawer,
    badge: picture =>
      logo.redraw((pen, width, height) => {
        const [x, y, wide, tall] = LETTERING
        pen.drawImage(
          picture,
          x,
          y,
          wide,
          tall,
          0,
          (height - (width * tall) / wide) / 2,
          width,
          (width * tall) / wide
        )
      }),
  }
}
