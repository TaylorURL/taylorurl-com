import { ExtrudeGeometry, Shape } from 'three'
import { block, disc, part } from '@utils/register/RegisterPartUtility'
import { screw } from '@utils/register/RegisterShapeUtility'

/** The body's outline from the side: a flat top, then the slope the keys sit on. */
function bodyShape() {
  const side = new Shape()
  side.moveTo(18, 12.3)
  side.lineTo(18, 14.4)
  side.lineTo(-3, 23.4)
  side.lineTo(-18, 23.4)
  side.lineTo(-18, 12.3)
  side.closePath()
  return side
}

function sideFittings(paint, side) {
  const slots = Array.from({ length: 6 }, (_, n) =>
    block([0.5, 0.62, 9 - Math.abs(n - 2.5) * 0.4], 0.2, paint.dark, [
      side * 20.1,
      15 + n * 1.25,
      -10,
    ])
  )
  const screws = [
    [3, 16],
    [3, -16],
    [9, 16],
    [9, -16],
  ].map(([y, z]) => {
    const head = screw(0.62, paint.steel, [side * 21.98, y, z])
    head.rotation.z = (-side * Math.PI) / 2
    return head
  })
  return [...slots, ...screws]
}

/** The blue case: the box the drawer slides into, and the sloped body on top of it. */
export function housing(paint) {
  const feet = [
    [-18, 16],
    [18, 16],
    [-18, -16],
    [18, -16],
  ].map(([x, z]) => disc(1.6, 1.2, paint.dark, [x, -0.5, z]))
  const body = new ExtrudeGeometry(bodyShape(), {
    depth: 39,
    bevelEnabled: true,
    bevelSize: 0.7,
    bevelThickness: 0.7,
    bevelOffset: -0.7,
    bevelSegments: 6,
  })
  body.translate(0, 0, -19.5)
  body.rotateY(-Math.PI / 2)
  return [
    block([44, 2, 40], 0.7, paint.blue, [0, 11, 0]),
    block([44, 1.6, 40], 0.6, paint.blue, [0, 0.8, 0]),
    block([2, 11, 40], 0.7, paint.blue, [-21, 6, 0]),
    block([2, 11, 40], 0.7, paint.blue, [21, 6, 0]),
    block([42, 10, 1.5], 0.4, paint.navy, [0, 6, -19]),
    // The seam where the body sits on the box.
    block([40.1, 0.5, 35.8], 0.1, paint.dark, [0, 12.1, 0]),
    // Runners the drawer rides on.
    block([0.5, 0.9, 36], 0.2, paint.steel, [-19.8, 3.4, 0.5]),
    block([0.5, 0.9, 36], 0.2, paint.steel, [19.8, 3.4, 0.5]),
    ...sideFittings(paint, -1),
    ...sideFittings(paint, 1),
    ...feet,
    part(body, paint.blue),
  ]
}
