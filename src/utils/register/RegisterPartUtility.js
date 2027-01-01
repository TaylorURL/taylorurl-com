import {
  CanvasTexture,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Shape,
  SRGBColorSpace,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

const FACE = "'Radio Canada Big', Arial, sans-serif"

/** A mesh that casts and takes shadows, at `[x, y, z]`. */
export function part(geometry, material, [x, y, z] = [0, 0, 0]) {
  const mesh = new Mesh(geometry, material)
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

/** A block `[width, height, depth]` with its edges rounded off by `radius`. */
export function block([width, height, depth], radius, material, at) {
  const round = Math.min(radius, width / 2.01, height / 2.01, depth / 2.01)
  return part(new RoundedBoxGeometry(width, height, depth, 5, round), material, at)
}

export function disc(radius, height, material, at) {
  return part(new CylinderGeometry(radius, radius, height, 32), material, at)
}

/** A rectangle with the logo's stepped corners, as an outline to extrude. */
export function steppedOutline(width, height, step) {
  const x = width / 2
  const y = height / 2
  const corner = [
    [x - 2 * step, y],
    [x - 2 * step, y - step],
    [x - step, y - step],
    [x - step, y - 2 * step],
    [x, y - 2 * step],
  ]
  const back = [...corner].reverse()
  const points = [
    ...corner,
    ...back.map(([a, b]) => [a, -b]),
    ...corner.map(([a, b]) => [-a, -b]),
    ...back.map(([a, b]) => [-a, b]),
  ]
  const shape = new Shape()
  points.forEach(([a, b], index) => (index ? shape.lineTo(a, b) : shape.moveTo(a, b)))
  shape.closePath()
  return shape
}

/** An outline given `depth`, its edges bevelled. */
export function slab(outline, depth, bevel, material, at) {
  const geometry = new ExtrudeGeometry(outline, {
    depth: depth - 2 * bevel,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelOffset: -bevel,
    bevelSegments: 4,
  })
  geometry.translate(0, 0, -(depth - 2 * bevel) / 2)
  return part(geometry, material, at)
}

/**
 * Artwork drawn on a canvas and laid on a flat plane. `redraw` draws it again.
 *
 * @param {[number, number]} size In the model's own units, which `draw` also works in.
 * @param {(pen: CanvasRenderingContext2D, width: number, height: number) => void} draw
 * @param {{ lit?: boolean, density?: number }} [options] `lit: false` glows like a screen.
 */
export function artwork([width, height], draw, at, { lit = true, density = 40 } = {}) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * density)
  canvas.height = Math.round(height * density)
  const pen = canvas.getContext('2d')
  pen.scale(density, density)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 16
  // Laid a hair above the face it sits on, which the offset keeps from flickering through.
  const surface = { map, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 }
  const material = lit
    ? new MeshStandardMaterial({ ...surface, roughness: 0.5 })
    : new MeshBasicMaterial({ ...surface, toneMapped: false })
  const mesh = new Mesh(new PlaneGeometry(width, height), material)
  mesh.position.set(...at)
  mesh.receiveShadow = lit
  mesh.redraw = next => {
    pen.clearRect(0, 0, width, height)
    next(pen, width, height)
    map.needsUpdate = true
  }
  mesh.redraw(draw)
  return mesh
}

export function write(pen, words, x, y, { size, color, weight = 650, align = 'center' }) {
  pen.font = `${weight} ${size}px ${FACE}`
  pen.fillStyle = color
  pen.textAlign = align
  pen.textBaseline = 'middle'
  pen.fillText(words, x, y)
}

export function fillRound(pen, [x, y, width, height], radius, color) {
  pen.fillStyle = color
  pen.beginPath()
  pen.roundRect(x, y, width, height, radius)
  pen.fill()
}

/** Draws a picture over the whole surface, cropped from the bottom. */
export function coverWith(pen, image, width, height) {
  const scale = Math.max(width / image.width, height / image.height)
  const cutWidth = width / scale
  const cutHeight = height / scale
  const left = (image.width - cutWidth) / 2
  pen.drawImage(image, left, 0, cutWidth, cutHeight, 0, 0, width, height)
}

export function assembly(...parts) {
  const group = new Group()
  group.add(...parts)
  return group
}
