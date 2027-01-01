import { PlaneGeometry } from 'three'
import {
  artwork,
  assembly,
  block,
  disc,
  part,
  slab,
  steppedOutline,
} from '@utils/register/RegisterPartUtility'
import { frame, screw } from '@utils/register/RegisterShapeUtility'

const SCREEN = [37.4, 22.9]
const PRICE = [23, 3.8]

/** A pane that only adds what it reflects to the picture behind it. */
function glass([width, height], paint, at) {
  const pane = part(new PlaneGeometry(width, height), paint.glass, at)
  pane.castShadow = false
  pane.receiveShadow = false
  return pane
}

function button(material, paint, x) {
  const ring = disc(1.25, 0.3, paint.steel, [x, -12.3, 1.5])
  const cap = screw(0.98, material, [x, -12.3, 1.72])
  ring.rotation.x = cap.rotation.x = Math.PI / 2
  return [ring, cap]
}

function hinge(paint) {
  const axle = disc(1.5, 16, paint.steel, [0, 2.1, -1.4])
  axle.rotation.z = Math.PI / 2
  const ends = [-7.4, 7.4].map(x => block([1.6, 4.6, 4.2], 0.6, paint.navy, [x, 1.2, -1.2]))
  return [axle, ...ends]
}

/** The client's screen with the price window under it, on its stand. */
export function monitorStand(paint) {
  const screen = artwork(SCREEN, () => {}, [0, 2.5, 1.84], { lit: false, density: 48 })
  const price = artwork(PRICE, () => {}, [-7.3, -12.3, 1.98], { lit: false, density: 60 })
  const priceWindow = assembly(
    block([23.8, 4.2, 1.3], 0.3, paint.navy, [-7.3, -12.3, 1.3]),
    price,
    glass(PRICE, paint, [-7.3, -12.3, 2.05]),
    frame([24.2, 4.9], 0.5, 0.5, paint.steel, [-7.3, -12.3, 1.85])
  )
  const vents = Array.from({ length: 7 }, (_, n) =>
    block([20, 0.5, 0.4], 0.15, paint.dark, [0, 4 + n * 1.5, -3.6])
  )
  const light = disc(0.24, 0.16, paint.lamp, [17, -14.3, 1.5])
  light.rotation.x = Math.PI / 2
  const monitor = assembly(
    slab(steppedOutline(42, 32, 1), 4, 0.45, paint.white, [0, 0, -0.5]),
    block([32, 22, 1.6], 0.6, paint.white, [0, 1.5, -2.8]),
    ...vents,
    block([38.6, 24, 0.5], 0.2, paint.dark, [0, 2.5, 1.5]),
    screen,
    glass(SCREEN, paint, [0, 2.5, 1.92]),
    frame([39.2, 24.7], 0.85, 0.5, paint.dark, [0, 2.5, 1.7]),
    block([24, 4.3, 0.3], 0.1, paint.dark, [-7.3, -12.3, 1.5]),
    priceWindow,
    ...[paint.blue, paint.navy, paint.steel].flatMap((cap, n) => button(cap, paint, 8.8 + n * 3.6)),
    light
  )
  monitor.rotation.x = -0.16
  const stand = assembly(
    block([13, 3.4, 6], 0.8, paint.navy, [0, -0.7, -1]),
    ...hinge(paint),
    monitor
  )
  stand.position.set(0, 25, -9.5)
  return { stand, monitor, priceWindow, screen, price }
}
