import {
  AdditiveBlending,
  CanvasTexture,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
} from 'three'

const GRAIN_SIZE = 128

/** The fine, even grain moulded plastic has. Drawn from a fixed seed, so each still matches. */
function plasticGrain() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = GRAIN_SIZE
  const pen = canvas.getContext('2d')
  const dots = pen.createImageData(GRAIN_SIZE, GRAIN_SIZE)
  let seed = 7
  for (let at = 0; at < dots.data.length; at += 4) {
    seed = (seed * 16807) % 2147483647
    dots.data.fill(110 + (seed % 70), at, at + 3)
    dots.data[at + 3] = 255
  }
  pen.putImageData(dots, 0, 0)
  const grain = new CanvasTexture(canvas)
  grain.wrapS = grain.wrapT = RepeatWrapping
  grain.repeat.set(3, 3)
  grain.anisotropy = 8
  return grain
}

const paint = (color, options) =>
  new MeshPhysicalMaterial({
    color,
    roughness: 0.36,
    metalness: 0,
    clearcoat: 0.3,
    clearcoatRoughness: 0.2,
    ...options,
  })

/** The register's materials, made once for each model. */
export function registerMaterials() {
  const grain = plasticGrain()
  const plastic = { roughnessMap: grain, bumpMap: grain, bumpScale: 0.25 }
  return {
    blue: paint('#0052c9', {
      roughness: 0.62,
      clearcoat: 0.18,
      clearcoatRoughness: 0.35,
      ...plastic,
    }),
    navy: paint('#0b2350', { roughness: 0.6, ...plastic }),
    white: paint('#f3f6fb', { roughness: 0.6, clearcoat: 0.15, ...plastic }),
    yellow: paint('#ffdc33', { roughness: 0.55, clearcoat: 0.15, ...plastic }),
    steel: paint('#c9d0db', { metalness: 1, roughness: 0.26, clearcoat: 0 }),
    brass: paint('#d3a544', { metalness: 1, roughness: 0.3, clearcoat: 0 }),
    dark: paint('#151b28', { roughness: 0.5 }),
    well: paint('#081a3c', { roughness: 0.75, clearcoat: 0 }),
    bill: paint('#c5d3c1', { roughness: 0.85, clearcoat: 0 }),
    lamp: new MeshStandardMaterial({
      color: '#1fd07a',
      emissive: '#1fd07a',
      emissiveIntensity: 1.2,
    }),
    glass: new MeshStandardMaterial({
      color: '#000',
      roughness: 0.12,
      transparent: true,
      opacity: 0.55,
      blending: AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
    }),
  }
}
