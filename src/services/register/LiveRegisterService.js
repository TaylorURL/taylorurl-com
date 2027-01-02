import { REGISTER_LOGO } from '@constants/register/RegisterConstants'
import { registerScene } from './RegisterSceneService'

const MARGIN = 1.3
const HOVER_YAW = 26
const HOVER_PITCH = 8
const DRAG_YAW = 0.45
const DRAG_PITCH = 0.25
const PITCH_LIMIT = { low: -12, high: 40 }
const TOUCH_HOLD_MS = 1200
const HELLO_MS = 520
const HELLO_YAW = 16
const RING_MS = 220
const PACE = 7
const STILL_ENOUGH = 0.02
// Longer than this between frames, this many times running, and the still does the job better.
const SLOW_FRAME_MS = 160
const SLOW_FRAMES = 6

const BACKGROUND_COMPILE = 'KHR_parallel_shader_compile'

const FACES = [500, 650, 700].map(weight => `${weight} 20px 'Radio Canada Big'`)

function load(src) {
  return new Promise((done, fail) => {
    const image = new Image()
    image.decoding = 'async'
    image.onload = () => done(image)
    image.onerror = () => fail(new Error(`The register could not load ${src}`))
    image.src = src
  })
}

/** Readies the shaders, off the main thread where the browser can. */
async function compile({ renderer, scene, camera }) {
  // three.js logs a warning when `compileAsync` runs without the extension.
  if (renderer.extensions.has(BACKGROUND_COMPILE)) await renderer.compileAsync(scene, camera)
  else renderer.compile(scene, camera)
}

/**
 * Runs the turning register over its still. It shows the canvas only while something moves and
 * hands back to the still, which is the better picture, once the model is back where the still is.
 *
 * @param {object} options
 * @param {HTMLElement} options.stage The box both pictures fill, and what is dragged.
 * @param {HTMLCanvasElement} options.canvas
 * @param {object} options.view An entry of `REGISTER_VIEWS`.
 * @param {{ src: string, price: string, unit: string }} options.sale What it opens showing.
 * @param {(moving: boolean) => void} options.onMoving
 * @param {() => void} options.onGiveUp Called when this device can't keep up.
 */
export async function liveRegister({ stage, canvas, view, sale, onMoving, onGiveUp }) {
  const [picture, logo] = await Promise.all([
    load(sale.src),
    load(REGISTER_LOGO),
    ...FACES.map(f => document.fonts.load(f)),
  ])
  const model = registerScene(canvas, view, MARGIN)
  model.show({ ...sale, picture })
  model.badge(logo)
  await compile(model)

  const at = { yaw: 0, pitch: 0, open: view.open, apart: view.apart }
  const goal = { ...at }
  const timers = new Set()
  let frame = 0
  let last = 0
  let slow = 0
  let seen = true
  let moving = false
  let held = null
  let asked = sale

  const resize = () => model.resize(stage.clientWidth * MARGIN, stage.clientHeight * MARGIN)

  const settled = () =>
    Object.keys(at).every(name => Math.abs(goal[name] - at[name]) < STILL_ENOUGH)
  const atHome = () =>
    !held && !goal.yaw && !goal.pitch && goal.open === view.open && goal.apart === view.apart

  function tick(now) {
    frame = 0
    const gap = now - last
    last = now
    slow = gap > SLOW_FRAME_MS && gap < 1000 ? slow + 1 : 0
    if (slow >= SLOW_FRAMES) {
      onGiveUp()
      return
    }
    const step = 1 - Math.exp((-PACE * Math.min(gap, 50)) / 1000)
    const done = settled()
    for (const name of Object.keys(at))
      at[name] = done ? goal[name] : at[name] + (goal[name] - at[name]) * step
    model.draw({
      yaw: view.yaw + at.yaw,
      pitch: view.pitch + at.pitch,
      open: Math.max(0, at.open),
      apart: Math.max(0, at.apart),
    })
    if (!moving) {
      moving = true
      onMoving(true)
    }
    if (!done) {
      wake()
      return
    }
    if (atHome()) {
      moving = false
      onMoving(false)
    }
  }

  function wake() {
    if (frame || !seen) return
    if (!moving) last = performance.now()
    frame = requestAnimationFrame(tick)
  }

  function later(run, delay) {
    const timer = setTimeout(() => {
      timers.delete(timer)
      run()
    }, delay)
    timers.add(timer)
  }

  const turnTo = (yaw, pitch) => {
    goal.yaw = yaw
    goal.pitch = pitch
    wake()
  }

  const onPointerMove = event => {
    if (held) {
      const yaw = goal.yaw + (event.clientX - held.x) * DRAG_YAW
      const pitch = goal.pitch + (event.clientY - held.y) * DRAG_PITCH
      held = { x: event.clientX, y: event.clientY }
      turnTo(yaw, Math.max(PITCH_LIMIT.low, Math.min(PITCH_LIMIT.high, pitch)))
      return
    }
    if (event.pointerType !== 'mouse') return
    const box = stage.getBoundingClientRect()
    const across = (event.clientX - box.left) / box.width - 0.5
    const down = (event.clientY - box.top) / box.height - 0.5
    turnTo(across * HOVER_YAW, down * HOVER_PITCH)
  }
  const onPointerDown = event => {
    held = { x: event.clientX, y: event.clientY }
    stage.setPointerCapture(event.pointerId)
  }
  const onPointerUp = event => {
    if (!held) return
    held = null
    // A whole turn is the same place, so it goes home the short way round.
    at.yaw = ((((at.yaw + 180) % 360) + 360) % 360) - 180
    if (event.pointerType === 'mouse' && event.type === 'pointerup') return
    later(() => !held && turnTo(0, 0), TOUCH_HOLD_MS)
  }
  const onPointerLeave = () => !held && turnTo(0, 0)

  const listeners = {
    pointermove: onPointerMove,
    pointerdown: onPointerDown,
    pointerup: onPointerUp,
    pointercancel: onPointerUp,
    pointerleave: onPointerLeave,
  }
  for (const [name, run] of Object.entries(listeners)) stage.addEventListener(name, run)
  canvas.addEventListener('webglcontextlost', onGiveUp)
  const sizes = new ResizeObserver(() => {
    resize()
    if (moving) wake()
  })
  sizes.observe(stage)
  const sight = new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting
    if (seen && !(settled() && atHome())) wake()
  })
  sight.observe(stage)
  resize()

  return {
    /** A small turn and back, to show that it turns. */
    hello() {
      turnTo(HELLO_YAW, 0)
      later(() => goal.yaw === HELLO_YAW && turnTo(0, 0), HELLO_MS)
    },
    /** Takes it apart by `amount`, 0 to 1. */
    takeApart(amount) {
      if (goal.apart === amount) return
      goal.apart = amount
      wake()
    },
    /** Shuts the drawer, changes the site and the price, and opens it again. */
    async ring(next) {
      if (next.src === asked.src) return
      asked = next
      goal.open = 0
      wake()
      const [nextPicture] = await Promise.all([
        load(next.src),
        new Promise(done => later(done, RING_MS)),
      ])
      if (asked !== next) return
      model.show({ ...next, picture: nextPicture })
      goal.open = view.open
      wake()
    },
    stop() {
      cancelAnimationFrame(frame)
      timers.forEach(clearTimeout)
      for (const [name, run] of Object.entries(listeners)) stage.removeEventListener(name, run)
      canvas.removeEventListener('webglcontextlost', onGiveUp)
      sizes.disconnect()
      sight.disconnect()
      model.dispose()
    },
  }
}
