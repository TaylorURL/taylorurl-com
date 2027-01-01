// Runs in the browser, loaded by RegisterCaptureService.js through Vite.
import { DirectionalLight } from 'three'
import { REGISTER_LOGO } from '@constants/register/RegisterConstants'
import { registerScene } from '@services/register/RegisterSceneService'

const SAMPLES = 20
const GOLDEN_TURN = 2.39996
const FADE_SHARE = 0.22
const SHADOW_INK = [7, 26, 61]
const QUALITY = 0.8
// The small still is for phones, whose sharper screens hide the loss.
const SMALL_QUALITY = 0.66
const SHARPEN = 1.5

const smooth = value => {
  const t = Math.max(0, Math.min(1, value))
  return t * t * (3 - 2 * t)
}

function picture(src) {
  return new Promise((done, fail) => {
    const image = new Image()
    image.onload = () => done(image)
    image.onerror = () => fail(new Error(`no picture at ${src}`))
    image.src = src
  })
}

function sheet(width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas.getContext('2d', { willReadFrequently: true })
}

/** The object and its floor shadow, each averaged over many positions of the lights. */
function averaged(stage, width, height) {
  const { renderer, scene, camera, floor, key } = stage
  const pen = sheet(width, height)
  const shoot = () => {
    renderer.render(scene, camera)
    pen.clearRect(0, 0, width, height)
    pen.drawImage(renderer.domElement, 0, 0)
    return pen.getImageData(0, 0, width, height).data
  }

  const dome = new DirectionalLight('#eef4ff', 1.5)
  dome.castShadow = true
  dome.shadow.mapSize.set(2048, 2048)
  Object.assign(dome.shadow.camera, { left: -130, right: 130, top: 130, bottom: -130, near: 10 })
  dome.shadow.normalBias = 0.2
  scene.add(dome)
  scene.environmentIntensity = 0.5
  key.intensity = 1.7
  floor.material.opacity = 0.34

  const home = key.position.clone()
  const sum = new Float32Array(width * height * 4)
  for (let n = 0; n < SAMPLES; n++) {
    const turn = n * GOLDEN_TURN
    const out = Math.sqrt((n + 0.5) / SAMPLES) * 38
    const rise = 1 - (0.55 * (n + 0.5)) / SAMPLES
    const reach = Math.sqrt(1 - rise * rise) * 220
    key.position.set(home.x + Math.cos(turn) * out, home.y, home.z + Math.sin(turn) * out)
    dome.position.set(Math.cos(turn * 1.7) * reach, rise * 220, Math.sin(turn * 1.7) * reach)
    const shot = shoot()
    for (let at = 0; at < shot.length; at += 4) {
      const alpha = shot[at + 3]
      for (let c = 0; c < 3; c++) sum[at + c] += shot[at + c] * alpha
      sum[at + 3] += alpha
    }
  }
  floor.visible = false
  return { sum, outline: shoot() }
}

/** The shadow is spread and blurred, so the separate light positions melt together. */
function composed({ sum, outline }, width, height) {
  const object = new ImageData(width, height)
  const shadow = new ImageData(width, height)
  const edge = Math.min(width, height) * FADE_SHARE
  for (let at = 0; at < sum.length; at += 4) {
    const x = (at / 4) % width
    const y = Math.floor(at / 4 / width)
    const fade = smooth(Math.min(x, width - x) / edge) * smooth(Math.min(height - y, y) / edge)
    const solid = outline[at + 3] / 255
    const weight = sum[at + 3]
    shadow.data.set(SHADOW_INK, at)
    shadow.data[at + 3] = (solid ? 46 * solid : weight / SAMPLES) * fade
    if (!weight || !solid) continue
    for (let c = 0; c < 3; c++) object.data[at + c] = sum[at + c] / weight
    object.data[at + 3] = outline[at + 3]
  }
  const lay = data => {
    const pen = sheet(width, height)
    pen.putImageData(data, 0, 0)
    return pen.canvas
  }
  const pen = sheet(width, height)
  pen.filter = `blur(${Math.round(height / 75)}px)`
  pen.drawImage(lay(shadow), 0, 0)
  pen.filter = 'none'
  pen.drawImage(lay(object), 0, 0)
  return pen.canvas
}

/**
 * Draws one still and returns it as a WebP data address for each width.
 *
 * @param {{ view: object, sale: { src: string, price: string, unit: string }, widths: number[] }} job
 */
export async function registerStill({ view, sale, widths }) {
  await Promise.all(
    [500, 650, 700].map(weight => document.fonts.load(`${weight} 20px 'Radio Canada Big'`))
  )
  // Drawn larger than it is saved, so thin edges stay smooth.
  const width = Math.round(Math.max(...widths) * SHARPEN)
  const height = Math.round((width * view.height) / view.width)
  const canvas = document.createElement('canvas')
  const stage = registerScene(canvas, view)
  stage.show({ ...sale, picture: await picture(sale.src) })
  stage.badge(await picture(REGISTER_LOGO))
  stage.renderer.setPixelRatio(1)
  stage.renderer.setSize(width, height, false)
  stage.draw()
  const whole = composed(averaged(stage, width, height), width, height)
  stage.dispose()
  const small = Math.min(...widths)
  return widths.map(wide => {
    const pen = sheet(wide, Math.round((wide * view.height) / view.width))
    pen.imageSmoothingQuality = 'high'
    pen.drawImage(whole, 0, 0, pen.canvas.width, pen.canvas.height)
    return pen.canvas.toDataURL('image/webp', wide === small ? SMALL_QUALITY : QUALITY)
  })
}
