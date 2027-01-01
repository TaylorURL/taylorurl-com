import {
  BufferGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  LatheGeometry,
  Path,
  PlaneGeometry,
  Shape,
  Vector2,
} from 'three'
import { part } from './RegisterPartUtility'

const CORNER_STEPS = 6
const DISH_RINGS = 6

/** A rectangle with round corners as points round its edge, `[x, z]`. */
function roundedRing(width, depth, radius) {
  const corners = [
    [1, 1, 0],
    [-1, 1, 1],
    [-1, -1, 2],
    [1, -1, 3],
  ]
  return corners.flatMap(([sx, sz, quarter]) =>
    Array.from({ length: CORNER_STEPS + 1 }, (_, n) => {
      const turn = (quarter + n / CORNER_STEPS) * (Math.PI / 2)
      return [
        sx * (width / 2 - radius) + Math.cos(turn) * radius,
        sz * (depth / 2 - radius) + Math.sin(turn) * radius,
      ]
    })
  )
}

/** How far a key's top sinks at `[x, z]`, for a key `[width, depth]` across. */
const sink = (x, z, [width, depth], dish) =>
  -dish * Math.max(0, 1 - (2 * x) ** 2 / width ** 2) * Math.max(0, 1 - (2 * z) ** 2 / depth ** 2)

/** A key: wider at the foot than the top, its edge rolled over and its top dished for a finger. */
export function keycap([width, height, depth], material, at, { lean = 0.24, dish = 0.16 } = {}) {
  const top = [width - 2 * lean, depth - 2 * lean]
  const roll = 0.2
  const profile = [
    [-height / 2, 0],
    [height / 2 - roll, lean],
    [height / 2 - roll * 0.45, lean + roll * 0.16],
    [height / 2 - roll * 0.12, lean + roll * 0.5],
    [height / 2, lean + roll],
  ]
  const rings = profile.map(([y, inset]) =>
    roundedRing(width - 2 * inset, depth - 2 * inset, 0.55).map(([x, z]) => [x, y, z])
  )
  const rim = rings.at(-1)
  for (let n = 1; n <= DISH_RINGS; n++) {
    const shrink = 1 - n / DISH_RINGS
    rings.push(
      rim.map(([x, y, z]) => [x * shrink, y + sink(x * shrink, z * shrink, top, dish), z * shrink])
    )
  }
  const around = rim.length
  const faces = []
  for (let ring = 0; ring < rings.length - 1; ring++) {
    for (let n = 0; n < around; n++) {
      const a = ring * around + n
      const b = ring * around + ((n + 1) % around)
      faces.push(a, a + around, b, b, a + around, b + around)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(rings.flat(2), 3))
  geometry.setIndex(faces)
  geometry.computeVertexNormals()
  return part(geometry, material, at)
}

/** A flat label bent to sit in a key's dish. */
export function dishedLabel([width, depth], dish = 0.16) {
  const label = new PlaneGeometry(width, depth, 12, 12)
  const points = label.attributes.position
  for (let n = 0; n < points.count; n++) {
    points.setZ(n, sink(points.getX(n), points.getY(n), [width, depth], dish))
  }
  return label
}

/** A flat rectangle with a hole in it, its edges bevelled, facing +z. */
export function frame([width, height], border, depth, material, at) {
  const outline = new Shape()
  const corners = (x, y) => [
    [-x, -y],
    [x, -y],
    [x, y],
    [-x, y],
  ]
  outline.setFromPoints(corners(width / 2, height / 2).map(([x, y]) => new Vector2(x, y)))
  const hole = new Path()
  hole.setFromPoints(
    corners(width / 2 - border, height / 2 - border)
      .reverse()
      .map(([x, y]) => new Vector2(x, y))
  )
  outline.holes.push(hole)
  const bevel = Math.min(border, depth) * 0.3
  const geometry = new ExtrudeGeometry(outline, {
    depth: depth - bevel,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelOffset: -bevel,
    bevelSegments: 3,
  })
  return part(geometry, material, at)
}

/** Turns a profile of `[radius, y]` points, from the middle of the top outward, round the y axis. */
export function turned(profile, material, at, segments = 48) {
  const points = profile.map(([radius, y]) => new Vector2(radius, y)).reverse()
  return part(new LatheGeometry(points, segments), material, at)
}

/** A screw head with a slot's shadow left to the part under it. */
export function screw(radius, material, at) {
  return turned(
    [
      [0, 0.12],
      [radius * 0.45, 0.12],
      [radius * 0.5, 0.26],
      [radius * 0.8, 0.24],
      [radius, 0.1],
      [radius, -0.2],
    ],
    material,
    at,
    32
  )
}
