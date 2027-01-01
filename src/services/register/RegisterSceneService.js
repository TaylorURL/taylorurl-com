import {
  DirectionalLight,
  Group,
  Mesh,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  ShadowMaterial,
  Vector3,
  WebGLRenderer,
} from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { cashRegister } from '@models/register/CashRegisterModel'

const LENS = 22
const MAX_PIXEL_RATIO = 2
const radians = degrees => (degrees * Math.PI) / 180

function shadowLight(color, strength, mapSize) {
  const light = new DirectionalLight(color, strength)
  light.castShadow = true
  light.shadow.mapSize.set(mapSize, mapSize)
  const reach = { left: -120, right: 120, top: 120, bottom: -120, near: 10, far: 500 }
  Object.assign(light.shadow.camera, reach)
  light.shadow.radius = 9
  light.shadow.normalBias = 0.15
  return light
}

/**
 * The register in a canvas.
 *
 * @param {HTMLCanvasElement} canvas
 * @param {object} view An entry of `REGISTER_VIEWS`.
 * @param {number} [margin] How many times larger than the view the canvas is, both ways, so a
 *   part that swings out of the picture is still drawn.
 */
export function registerScene(canvas, view, margin = 1) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.toneMapping = NeutralToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap

  const scene = new Scene()
  const rooms = new PMREMGenerator(renderer)
  scene.environment = rooms.fromScene(new RoomEnvironment(), 0.03).texture
  scene.environmentIntensity = 0.75
  rooms.dispose()

  const key = shadowLight('#fff6ea', 2.3, 1024)
  key.position.set(-90, 170, 130)
  const rim = new DirectionalLight('#bcd0ff', 1.1)
  rim.position.set(140, 60, -60)
  scene.add(key, rim)

  const register = cashRegister()
  const turntable = new Group()
  turntable.add(register.group)
  const floor = new Mesh(
    new PlaneGeometry(900, 900),
    new ShadowMaterial({ color: '#071a3d', opacity: 0.14 })
  )
  floor.rotation.x = -Math.PI / 2
  floor.position.y = -1.1
  floor.receiveShadow = true
  scene.add(turntable, floor)

  // Widening the lens by the margin, not moving back, keeps the perspective of the still.
  const lens = (2 * Math.atan(margin * Math.tan(radians(LENS) / 2)) * 180) / Math.PI
  const camera = new PerspectiveCamera(lens, view.width / view.height, 10, 5000)
  const distance = view.size / 2 / Math.tan(radians(LENS) / 2)
  const target = new Vector3(...view.to)

  return {
    renderer,
    scene,
    camera,
    floor,
    key,
    show: register.show,
    badge: register.badge,
    resize(width, height) {
      renderer.setPixelRatio(Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio))
      renderer.setSize(width, height, false)
    },
    /** Turns are in degrees; `open` and `apart` go from 0 to 1. */
    draw({ yaw = view.yaw, pitch = view.pitch, open = view.open, apart = view.apart } = {}) {
      register.arrange({ open, apart })
      turntable.rotation.y = radians(yaw)
      const rise = radians(pitch)
      camera.position.set(
        target.x,
        target.y + Math.sin(rise) * distance,
        target.z + Math.cos(rise) * distance
      )
      camera.lookAt(target)
      renderer.render(scene, camera)
    },
    dispose() {
      scene.traverse(part => {
        part.geometry?.dispose()
        part.material?.map?.dispose()
        part.material?.dispose()
        part.shadow?.dispose?.()
      })
      scene.environment.dispose()
      renderer.dispose()
    },
  }
}
