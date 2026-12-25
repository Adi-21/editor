import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { filmGrade } from '../house/grade'
import { loadModel, photoSurface, tinted } from '../house/models'
import { type Planting, Plants } from '../house/plants'
import { carPaint, unrepeated } from '../house/site'
import { Sky, scatter } from '../house/sky'
import { Building } from './building'
import { FLOORS } from './floors'
import { HOMES, offFloor, onFloor, PASSAGES, PODIUM, STEP } from './plate'
import type { Unit } from './units'

const DEG = Math.PI / 180
const PLASTER = '#FBF7F1'
const MIST = '#EAE1D6'
const IRIS = '#7A4A2B'

/** Where the middle of the tower's floor stands. */
const CENTRE = { x: 0, z: 0.5 }
/**
 * The railway and the road under it: a point it passes through and the way it runs, which
 * is across the front of the podium and away to the north-west.
 */
const LINE = { x: -10, z: 44, turn: 20 * DEG, road: 27, deck: 13.5 }
/** The avenue down the east side, which meets the road under the railway. */
const AVENUE = { x: 64, width: 22 }
/** The podium's corners, going round with the outside on the left: front, east, back, west. */
const PODIUM_PLAN: [number, number][] = [
  [-38, 17.5],
  [46, 48],
  [46, -22],
  [-38, -22],
]
const EYE = 1.6
/** Metres a second: shown round, and walking on one's own. */
const TOUR_SPEED = 0.85
const STEP_SPEED = 1.5
const TURN_SPEED = 1.7
/** The room a walker takes up, as a circle on the floor. */
const GIRTH = 0.2
const ABOVE_FOV = 30
/** The colour the district fades to in the distance. */
const MIST_FAR = '#C3CDD2'
const INSIDE_FOV = 64
const TOP = PODIUM + FLOORS * STEP
const STEERING = new Set([
  'w',
  'a',
  's',
  'd',
  'q',
  'e',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
])

type Mode = 'outside' | 'floor' | 'in' | 'inside' | 'out'
/** How long each move between two views takes, and the view it ends in. */
const SECONDS = { in: 3, out: 2.2 } as const
const NEXT = { in: 'inside', out: 'floor' } as const
export type TowerState = {
  mode: Mode
  floor: number
  flat: number
  /** Being shown round, rather than standing or walking on one's own. */
  walking: boolean
  /** The room the walker stands in, as its place in the home's list of spaces. */
  room: number
}
/** The floor pointed at on the standing tower, and where on the canvas the pointer is. */
export type TowerHover = { floor: number; x: number; y: number }
/** What a visitor is pressing: forwards, to the right and a turn to the left, each from -1 to 1. */
export type Steer = { ahead: number; aside: number; turn: number }
type Options = {
  canvas: HTMLCanvasElement
  onReady: () => void
  onState: (state: TowerState) => void
  onHover: (hover: TowerHover | null) => void
  /** Called when a floor of the standing tower is chosen. */
  onPick: (floor: number) => void
  /** Called as the walker moves: the home, a point of its own plan and the way faced there. */
  onStep: (flat: number, x: number, z: number, turn: number) => void
}
type Pose = { position: THREE.Vector3; target: THREE.Vector3; fov: number }
/** A stretch of wall a walker cannot pass: its two ends and half its thickness. */
type Block = { ax: number; az: number; bx: number; bz: number; half: number }
/** The route round one kind of home, where the way in lands on it, and its walls. */
type Walk = {
  curve: THREE.CatmullRomCurve3
  length: number
  entry: number
  door: number
  blocks: Block[]
}

type Draw = (context: CanvasRenderingContext2D, width: number, height: number) => void

/** A small drawn texture: the things a photograph cannot give, such as a run of windows. */
function drawn(width: number, height: number, draw: Draw) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (context) draw(context, width, height)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.anisotropy = 16
  return texture
}

/** One bay of a home's glazing: two tall panes, an opening light and a white upstand. */
const bay: Draw = (context, width, height) => {
  const glass = context.createLinearGradient(0, 0, 0, height)
  glass.addColorStop(0, '#C3CEDD')
  glass.addColorStop(1, '#7F8CA6')
  context.fillStyle = glass
  context.fillRect(0, 0, width, height)
  context.fillStyle = 'rgba(255, 255, 255, 0.16)'
  context.fillRect(width * 0.08, height * 0.26, width * 0.3, height * 0.56)
  context.fillStyle = '#EEEAE4'
  context.fillRect(0, height * 0.84, width, height * 0.16)
  context.fillStyle = '#2C2924'
  context.fillRect(0, 0, width * 0.035, height)
  context.fillRect(width * 0.965, 0, width * 0.035, height)
  context.fillRect(width * 0.47, 0, width * 0.025, height * 0.84)
  context.fillRect(0, height * 0.2, width, height * 0.018)
  context.fillRect(0, height * 0.83, width, height * 0.02)
}

/** One shop on the street: a Plaster fascia with an Iris line, stone piers and a glazed front. */
const shopfront: Draw = (context, width, height) => {
  const glass = context.createLinearGradient(0, 0, 0, height)
  glass.addColorStop(0, '#59627C')
  glass.addColorStop(1, '#2F3448')
  context.fillStyle = glass
  context.fillRect(0, 0, width, height)
  const warm = context.createRadialGradient(
    width / 2,
    height * 0.72,
    0,
    width / 2,
    height * 0.72,
    width * 0.5,
  )
  warm.addColorStop(0, 'rgba(255, 214, 160, 0.5)')
  warm.addColorStop(1, 'rgba(255, 214, 160, 0)')
  context.fillStyle = warm
  context.fillRect(0, height * 0.24, width, height * 0.76)
  context.fillStyle = '#211E1B'
  for (const x of [0.28, 0.5, 0.72]) context.fillRect(width * x - 2, height * 0.24, 4, height)
  context.fillRect(0, height * 0.44, width, 3)
  context.fillStyle = '#F3EFE9'
  context.fillRect(0, 0, width, height * 0.2)
  context.fillStyle = IRIS
  context.fillRect(0, height * 0.2, width, height * 0.035)
  context.fillStyle = '#DED8CF'
  context.fillRect(0, 0, width * 0.045, height)
  context.fillRect(width * 0.955, 0, width * 0.045, height)
  context.fillRect(0, height * 0.955, width, height * 0.045)
}

/** The car park levels over the shops: slats with the dark showing between them. */
const louvres: Draw = (context, width, height) => {
  context.fillStyle = '#EFEBE5'
  context.fillRect(0, 0, width, height)
  context.fillStyle = '#8F887E'
  for (let y = 0; y < height; y += 16) context.fillRect(0, y + 10, width, 6)
}

/** One carriage of the train: a white body, a blue band and a run of dark windows. */
const carriage: Draw = (context, width, height) => {
  context.fillStyle = '#F2F4F7'
  context.fillRect(0, 0, width, height)
  context.fillStyle = '#2F56C8'
  context.fillRect(0, height * 0.62, width, height * 0.2)
  context.fillStyle = '#1D2433'
  for (let pane = 0; pane < 8; pane++) {
    context.fillRect(width * (0.03 + pane * 0.121), height * 0.24, width * 0.095, height * 0.3)
  }
}

/** Windows for the plainer buildings round about. The grey corner is their roofs. */
const windows: Draw = (context, width, height) => {
  context.fillStyle = '#FFFFFF'
  context.fillRect(0, 0, width, height)
  const pane = context.createLinearGradient(0, 0, 0, height)
  pane.addColorStop(0, '#9AA7BC')
  pane.addColorStop(1, '#64708A')
  context.fillStyle = pane
  for (let row = 0; row < 4; row++) {
    for (let column = 0; column < 4; column++) {
      context.fillRect(10 + column * 32, 6 + row * 32, 20, 17)
    }
  }
  context.fillStyle = '#8C8884'
  context.fillRect(0, height - 8, 8, 8)
}

const inOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)

/** The walls of a home as a walker meets them: every run of wall between its doors. */
function blocksOf(unit: Unit) {
  const blocks: Block[] = []
  for (const { a, b, t, open = [] } of unit.walls) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    const at = (far: number) =>
      [a[0] + ((b[0] - a[0]) * far) / length, a[1] + ((b[1] - a[1]) * far) / length] as const
    const doors = open.filter((each) => each.kind === 'door').sort((p, q) => p.at - q.at)
    let from = 0
    for (const door of [...doors, { at: length, w: 0 }]) {
      if (door.at > from) {
        const [ax, az] = at(from)
        const [bx, bz] = at(door.at)
        blocks.push({ ax, az, bx, bz, half: t / 2 })
      }
      from = door.at + door.w
    }
  }
  return blocks
}

/** How far round a route its nearest point to (x, z) is, from 0 to 1. */
function nearest(curve: THREE.CatmullRomCurve3, x: number, z: number) {
  const spot = new THREE.Vector3(x, EYE, z)
  let best = 0
  let least = Number.POSITIVE_INFINITY
  for (let i = 0; i < 240; i++) {
    const gap = curve.getPointAt(i / 240).distanceToSquared(spot)
    if (gap < least) {
      least = gap
      best = i / 240
    }
  }
  return best
}

/**
 * One floor of the tower laid open, and a walk through any of its homes. The floors above
 * fold away, so the chosen home is seen from above with its roof off. From there the
 * camera drops inside to eye height, where the visitor is shown round or walks it on their
 * own, room by room, with the real view out of its windows.
 */
export class TowerScene {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(ABOVE_FOV, 1, 0.2, 2600)
  private sky: Sky
  private plants: Plants | null = null
  private sun = new THREE.DirectionalLight('#FFE9C8', 5.2)
  private line = new THREE.Group()
  private train = new THREE.Group()
  private building = new Building()
  private cars: THREE.InstancedMesh | null = null
  private traffic: { lane: number; start: number; speed: number }[] = []
  private textures: THREE.Texture[] = []
  private walks = new Map<Unit, Walk>()
  /** The tower as plain boxes, one a home and one a corridor, for telling what is pointed at. */
  private volumes = [
    ...HOMES.map(({ unit, at }) => ({ at, x0: 0, x1: unit.w, z0: -1.2, z1: unit.d })),
    ...PASSAGES.map(({ rect: [x0, z0, x1, z1], at }) => ({ at, x0, x1, z0, z1 })),
  ]
  private orbit = { azimuth: 24, elevation: 23 }
  private along = 0
  /** Where the walker stands in the home's own plan, once off the tour. */
  private feet: { x: number; z: number } | null = null
  private room = -1
  private keys = new Set<string>()
  private pad: Steer = { ahead: 0, aside: 0, turn: 0 }
  private mode: Mode = 'outside'
  private progress = 0
  private flat = 0
  /** The point of the floor the camera hangs over. It eases across to the chosen home. */
  private spot = new THREE.Vector3()
  /** Set while the visitor's own turn of the floor eases back out. */
  private squaring = false
  /** The side the camera looks from. It follows the chosen home round the floor. */
  private facing = 0
  private floor = 17
  /** The open floor's height in floors. It eases towards `floor` on the ride up or down. */
  private level = 17
  private cutAt = { level: -1, open: -1, built: false }
  private walking = false
  /** On the tour this turns the head away from the route. Off it, it is the way faced. */
  private look = { yaw: 0, pitch: 0 }
  private azimuth = 0
  private time = 0
  /** Inside a home the picture is drawn through a pass that darkens corners and contact. */
  private composer: EffectComposer
  private contact: GTAOPass
  private shade = new THREE.HemisphereLight('#FFFFFF', '#8FA08C', 0.5)
  /** How settled the walker is indoors: the contact shading eases in with it. */
  private indoors = 0
  private frame = 0
  private last = 0
  private visible = false
  /** Nothing is drawn until a home is opened, nor once the visitor is back at its plan. */
  private shown = false
  private disposed = false
  private dirty = true
  private drag: { x: number; y: number; moved: number } | null = null
  private raycaster = new THREE.Raycaster()
  private reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  private resizeObserver: ResizeObserver
  private viewObserver: IntersectionObserver

  constructor(private options: Options) {
    const { canvas } = options
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    filmGrade(this.renderer)(1)
    this.sky = new Sky(this.renderer, 2400, MIST_FAR)
    this.scene.fog = new THREE.FogExp2(MIST_FAR, 0.0012)

    // The photographed sky lights the scene; this only lifts the shade a little.
    this.scene.add(this.shade)
    this.composer = new EffectComposer(
      this.renderer,
      new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }),
    )
    this.contact = new GTAOPass(this.scene, this.camera)
    this.contact.updateGtaoMaterial({ radius: 0.5, thickness: 1, scale: 1.15, samples: 8 })
    this.composer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25))
    this.composer.addPass(new RenderPass(this.scene, this.camera))
    this.composer.addPass(this.contact)
    this.composer.addPass(new OutputPass())
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(2048, 2048)
    this.sun.shadow.bias = -0.0004
    this.sun.shadow.normalBias = 0.05
    this.scene.add(this.sun, this.sun.target, this.sky.group)

    this.line.position.set(LINE.x, 0, LINE.z)
    this.line.rotation.y = -LINE.turn
    this.scene.add(this.line)
    this.buildGround()
    this.buildPodium()
    this.buildRailway()
    this.building.group.position.set(CENTRE.x, 0, CENTRE.z)
    this.scene.add(this.building.group)
    this.buildPlanting(this.buildCity())

    for (const { unit } of HOMES) {
      if (this.walks.has(unit)) continue
      const curve = new THREE.CatmullRomCurve3(
        unit.walk.map(([x, z]) => new THREE.Vector3(x, EYE, z)),
        true,
      )
      // The way in comes down over the living room's window and lands on the route beside it.
      const [x0, z0, x1] = unit.spaces.find((space) => space.id === 'living')!.rect
      const door = (x0 + x1) / 2
      this.walks.set(unit, {
        curve,
        length: curve.getLength(),
        entry: nearest(curve, door, z0 + 1.6),
        door,
        blocks: blocksOf(unit),
      })
    }

    canvas.addEventListener('pointerdown', this.onPointerDown)
    canvas.addEventListener('pointermove', this.onPointerMove)
    canvas.addEventListener('pointerup', this.onPointerUp)
    canvas.addEventListener('pointercancel', this.onPointerLeave)
    canvas.addEventListener('pointerleave', this.onPointerLeave)
    canvas.addEventListener('keydown', this.onKeyDown)
    canvas.addEventListener('keyup', this.onKeyUp)
    canvas.addEventListener('blur', this.release)
    this.reduced.addEventListener('change', this.wake)

    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.resizeObserver.observe(canvas)
    this.viewObserver = new IntersectionObserver(
      ([entry]) => {
        this.visible = Boolean(entry?.isIntersecting)
        if (this.visible) this.start()
      },
      { rootMargin: '120px' },
    )
    this.viewObserver.observe(canvas)
    this.aimSun()
    this.resize()
    this.load()
  }

  /** Shows the whole tower from outside, to be turned and pointed at. */
  showTower(floor: number) {
    this.floor = THREE.MathUtils.clamp(floor - 1, 0, FLOORS - 1)
    this.level = this.floor
    this.feet = null
    this.walking = false
    this.room = -1
    this.building.occupy(null)
    this.building.highlight(null)
    this.building.mark(this.floor)
    this.shown = true
    if (this.mode === 'outside') this.emit()
    else this.go('outside')
  }

  /** Shows one home of a floor from above with its roof off. Floors count from 1. */
  open(floor: number, flat: number) {
    this.floor = THREE.MathUtils.clamp(floor - 1, 0, FLOORS - 1)
    this.level = this.floor
    this.flat = flat
    this.spot.copy(this.over(flat))
    this.facing = this.bearing(flat)
    this.azimuth = 0
    this.squaring = false
    this.feet = null
    this.walking = false
    this.room = -1
    this.building.occupy(null)
    this.building.highlight(null)
    this.building.mark(null)
    this.shown = true
    this.go('floor')
  }

  /** Stops drawing, for as long as the model is out of sight. */
  close() {
    this.shown = false
    this.release()
  }

  /** Brings the camera across to another home of the open floor. */
  focusOn(flat: number) {
    if (this.mode !== 'floor') return
    this.flat = flat
    this.squaring = true
    this.building.highlight(null)
    this.emit()
  }

  /** Drops into the home the camera is over and starts showing the visitor round. */
  enter() {
    if (this.mode !== 'floor') return
    this.building.highlight(null)
    this.building.occupy(this.flat)
    this.along = this.walk.entry
    this.feet = null
    this.look = { yaw: 0, pitch: 0 }
    // Asked for less motion: arrive standing still, and move only when told to.
    this.walking = !this.reduced.matches
    this.go('in')
  }

  /** Lifts the camera out of the home, back over it with its roof off. */
  showPlan() {
    if (this.mode !== 'inside') return
    this.release()
    this.go('out')
  }

  /** Moves to another floor: a ride up or down over the open floor, a cut once inside. */
  setFloor(floor: number) {
    this.floor = THREE.MathUtils.clamp(floor - 1, 0, FLOORS - 1)
    if (this.mode === 'outside') this.building.mark(this.floor)
    this.emit()
  }

  /** Starts or stops the tour. It picks the route up at the point nearest the walker. */
  setWalking(walking: boolean) {
    if (walking && this.feet) {
      this.along = nearest(this.walk.curve, this.feet.x, this.feet.z)
      this.feet = null
      this.look = { yaw: 0, pitch: 0 }
    }
    this.walking = walking
    this.emit()
  }

  /** Takes what the on-screen buttons are holding down. The keyboard adds to it. */
  steer(pad: Steer) {
    this.pad = pad
    this.wake()
  }

  private release = () => {
    this.keys.clear()
    this.pad = { ahead: 0, aside: 0, turn: 0 }
  }

  private go(mode: Mode) {
    this.mode = mode
    this.progress = 0
    this.emit()
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.frame)
    const { canvas } = this.options
    canvas.removeEventListener('pointerdown', this.onPointerDown)
    canvas.removeEventListener('pointermove', this.onPointerMove)
    canvas.removeEventListener('pointerup', this.onPointerUp)
    canvas.removeEventListener('pointercancel', this.onPointerLeave)
    canvas.removeEventListener('pointerleave', this.onPointerLeave)
    canvas.removeEventListener('keydown', this.onKeyDown)
    canvas.removeEventListener('keyup', this.onKeyUp)
    canvas.removeEventListener('blur', this.release)
    this.reduced.removeEventListener('change', this.wake)
    this.resizeObserver.disconnect()
    this.viewObserver.disconnect()
    for (const texture of this.textures) texture.dispose()
    this.plants?.dispose()
    this.building.dispose()
    this.sky.dispose()
    this.contact.dispose()
    this.composer.dispose()
    this.renderer.dispose()
  }

  private emit() {
    this.options.onState({
      mode: this.mode,
      floor: this.floor + 1,
      flat: this.flat,
      walking: this.walking,
      room: this.room,
    })
    this.wake()
  }

  private wake = () => {
    this.dirty = true
    this.start()
  }

  // ── Building ────────────────────────────────────────────────────────────

  private box(
    material: THREE.Material,
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    z0: number,
    z1: number,
    parent: THREE.Object3D = this.scene,
  ) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), material)
    mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
    mesh.castShadow = true
    mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }

  /** A photographed surface for a slab this big, with a tile every `metres`. */
  private surface(name: string, width: number, depth: number, metres: number, roughness: number) {
    const material = photoSurface(name, width, depth, metres, roughness)
    this.textures.push(material.map!, material.normalMap!)
    return material
  }

  private flatOn(
    material: THREE.Material,
    w: number,
    d: number,
    x: number,
    z: number,
    y: number,
    parent: THREE.Object3D = this.scene,
  ) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), material)
    mesh.rotation.x = -Math.PI / 2
    mesh.position.set(x, y, z)
    mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }

  /** How far a point is from the middle of the road under the railway, and how far along it. */
  private fromLine(x: number, z: number) {
    const dx = x - LINE.x
    const dz = z - LINE.z
    const cos = Math.cos(LINE.turn)
    const sin = Math.sin(LINE.turn)
    return { across: -dx * sin + dz * cos, along: dx * cos + dz * sin }
  }

  /** True where something is already built: a road, the avenue or the podium. */
  private taken(x: number, z: number, margin: number) {
    const { across } = this.fromLine(x, z)
    if (Math.abs(across) < LINE.road / 2 + margin) return true
    if (Math.abs(x - AVENUE.x) < AVENUE.width / 2 + margin && across < 0) return true
    return x > -40 - margin && x < 48 + margin && z > -24 - margin && across < 0
  }

  /** White lane markings, each [x, z, width, length], laid flat on `parent`. */
  private marks(spots: [number, number, number, number][], parent: THREE.Object3D) {
    const flat = new THREE.PlaneGeometry(1, 1)
    flat.rotateX(-Math.PI / 2)
    const paint = new THREE.InstancedMesh(
      flat,
      new THREE.MeshStandardMaterial({ color: '#EAE6E0', roughness: 0.7 }),
      spots.length,
    )
    const place = new THREE.Object3D()
    spots.forEach(([x, z, w, d], index) => {
      place.position.set(x, 0.085, z)
      place.scale.set(w, 1, d)
      place.updateMatrix()
      paint.setMatrixAt(index, place.matrix)
    })
    paint.receiveShadow = true
    parent.add(paint)
  }

  private buildGround() {
    // Under the trees the ground is in shade, so it is far darker than a lawn.
    const floor = this.surface('grass', 4000, 4000, 5, 1)
    floor.color.set('#4E6B45')
    const ground = new THREE.Mesh(new THREE.CircleGeometry(2000, 64), unrepeated(floor))
    ground.rotation.x = -Math.PI / 2
    ground.receiveShadow = true
    this.scene.add(ground)

    // The avenue down the east side, with a planted strip along its middle.
    const { x, width } = AVENUE
    const from = 75
    const to = -1000
    const long = from - to
    const mid = (from + to) / 2
    this.flatOn(this.surface('asphalt', width, long, 6, 0.9), width, long, x, mid, 0.05)
    const verge = this.surface('grass', 2.4, long, 2.4, 1)
    verge.color.set('#A9C79A')
    this.flatOn(verge, 2.4, long, x, mid, 0.07)
    const spots: [number, number, number, number][] = []
    for (let along = to; along < from - 16; along += 9) {
      for (const lane of [-6.4, 6.4]) spots.push([x + lane, along, 0.16, 3])
    }
    this.marks(spots, this.scene)
  }

  /** A drawn frontage standing on one face of the podium, `bays` wide. */
  private frontage(
    draw: Draw,
    size: [number, number],
    bays: number,
    rows: number,
    from: [number, number],
    to: [number, number],
    y0: number,
    y1: number,
    gloss: number,
  ) {
    const map = drawn(size[0], size[1], draw)
    map.repeat.set(bays, rows)
    this.textures.push(map)
    const width = Math.hypot(to[0] - from[0], to[1] - from[1])
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width, y1 - y0),
      new THREE.MeshStandardMaterial({ map, roughness: 1 - gloss, metalness: gloss * 0.5 }),
    )
    mesh.position.set((from[0] + to[0]) / 2, (y0 + y1) / 2, (from[1] + to[1]) / 2)
    mesh.rotation.y = Math.atan2(from[1] - to[1], to[0] - from[0])
    mesh.receiveShadow = true
    this.scene.add(mesh)
  }

  /** The podium: a wedge of shops under two car park levels, with a garden and pool on top. */
  private buildPodium() {
    const middle = PODIUM_PLAN.reduce(([x, z], [px, pz]) => [x + px / 4, z + pz / 4], [0, 0])
    // `grown` moves every corner out from the middle, so one layer can stand proud of the next.
    const layer = (material: THREE.Material, y0: number, y1: number, grown: number) => {
      const shape = new THREE.Shape(
        PODIUM_PLAN.map(([x, z]) => {
          const out = 1 + grown / Math.hypot(x - middle[0]!, z - middle[1]!)
          return new THREE.Vector2(
            middle[0]! + (x - middle[0]!) * out,
            -(middle[1]! + (z - middle[1]!) * out),
          )
        }),
      )
      const mesh = new THREE.Mesh(
        new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false }),
        material,
      )
      mesh.rotation.x = -Math.PI / 2
      mesh.position.y = y0
      mesh.castShadow = true
      mesh.receiveShadow = true
      this.scene.add(mesh)
    }
    const stone = new THREE.MeshStandardMaterial({ color: MIST, roughness: 0.85 })
    const white = new THREE.MeshStandardMaterial({ color: PLASTER, roughness: 0.7 })
    layer(stone, 0, PODIUM - 0.5, -0.3)
    layer(white, 4.2, 4.6, 0.5)
    layer(white, PODIUM - 0.5, PODIUM, 0.5)
    // The roof's paving follows the same outline. Its pattern is set in metres.
    const paving = this.surface('paving', 1, 1, 3, 0.8)
    layer(paving, PODIUM, PODIUM + 0.04, -0.6)

    // Shops at the street and the car park's slats above them. The back has slats only.
    PODIUM_PLAN.forEach((from, index) => {
      const to = PODIUM_PLAN[(index + 1) % PODIUM_PLAN.length]!
      const length = Math.hypot(to[0] - from[0], to[1] - from[1])
      if (index !== 2) {
        this.frontage(shopfront, [512, 256], Math.round(length / 6.4), 1, from, to, 0, 4.2, 0.7)
      }
      this.frontage(
        louvres,
        [32, 64],
        1,
        index === 2 ? 9 : 4,
        from,
        to,
        index === 2 ? 0 : 4.6,
        9.1,
        0.1,
      )
    })

    // The garden on the roof: lawns, and a pool with its terrace.
    const water = new THREE.MeshStandardMaterial({
      color: '#2F9DB8',
      emissive: '#49C6DC',
      emissiveIntensity: 0.12,
      roughness: 0.04,
    })
    const turf = (x0: number, x1: number, z0: number, z1: number) => {
      const grass = this.surface('grass', x1 - x0, z1 - z0, 3, 1)
      grass.color.set('#FFFFFF').multiplyScalar(1.3)
      this.box(grass, x0, x1, PODIUM, PODIUM + 0.14, z0, z1).castShadow = false
    }
    turf(24, 45, -21, -4)
    turf(35, 45, -4, 30)
    turf(21, 33, 17, 36)
    turf(-18, 2, 18.5, 23.5)
    this.box(white, -35, -5, PODIUM, PODIUM + 0.22, 8, 17)
    this.box(water, -33, -7, PODIUM + 0.22, PODIUM + 0.26, 10, 15)
  }

  /** The railway on its viaduct, the road beneath it, and the train. */
  private buildRailway() {
    const { road, deck } = LINE
    const long = 1700
    const concrete = new THREE.MeshStandardMaterial({ color: '#CBC8C3', roughness: 0.85 })
    const bed = new THREE.MeshStandardMaterial({ color: '#6F6C68', roughness: 0.95 })
    this.flatOn(this.surface('asphalt', long, road, 6, 0.9), long, road, 0, 0, 0.06, this.line)
    this.box(concrete, -long / 2, long / 2, 0, 0.22, -1.6, 1.6, this.line).castShadow = false
    this.box(concrete, -long / 2, long / 2, deck - 1.3, deck, -5, 5, this.line)
    for (const side of [-1, 1]) {
      this.box(
        concrete,
        -long / 2,
        long / 2,
        deck,
        deck + 1.1,
        side * 5 - 0.15,
        side * 5 + 0.15,
        this.line,
      )
    }
    this.flatOn(bed, long, 8, 0, 0, deck + 0.02, this.line)

    const unit = new THREE.BoxGeometry(1, 1, 1)
    const count = Math.floor(long / 30)
    const piers = new THREE.InstancedMesh(unit, concrete, count * 2)
    const place = new THREE.Object3D()
    for (let index = 0; index < count; index++) {
      const x = -long / 2 + 15 + index * 30
      place.position.set(x, (deck - 2.4) / 2, 0)
      place.scale.set(2.2, deck - 2.4, 2)
      place.updateMatrix()
      piers.setMatrixAt(index * 2, place.matrix)
      place.position.set(x, deck - 1.85, 0)
      place.scale.set(2.8, 1.1, 8.6)
      place.updateMatrix()
      piers.setMatrixAt(index * 2 + 1, place.matrix)
    }
    piers.castShadow = true
    piers.receiveShadow = true
    this.line.add(piers)

    const spots: [number, number, number, number][] = []
    for (let x = -long / 2; x < long / 2; x += 9) {
      for (const lane of [-9.6, -5.8, 5.8, 9.6]) spots.push([x, lane, 3, 0.16])
    }
    // A crossing where the avenue comes in.
    const junction = this.fromLine(AVENUE.x, LINE.z + Math.tan(LINE.turn) * (AVENUE.x - LINE.x))
    for (let stripe = 0; stripe < 12; stripe++) {
      spots.push([junction.along - 22, -11 + stripe * 0.9, 3.4, 0.5])
    }
    this.marks(spots, this.line)

    const livery = drawn(256, 64, carriage)
    this.textures.push(livery)
    const side = new THREE.MeshStandardMaterial({ map: livery, roughness: 0.35, metalness: 0.3 })
    const roof = new THREE.MeshStandardMaterial({ color: '#DADDE2', roughness: 0.5 })
    for (let car = 0; car < 6; car++) {
      const body = new THREE.Mesh(new THREE.BoxGeometry(21, 3.5, 3), [
        side,
        side,
        roof,
        roof,
        side,
        side,
      ])
      body.position.set(car * 21.8, deck + 2.1, -2.1)
      body.castShadow = true
      this.train.add(body)
    }
    this.line.add(this.train)
  }

  /**
   * The buildings round about: low blocks among the trees and a cluster of towers in the
   * haze to the north. Returns where each stands, so no tree is planted in one.
   */
  private buildCity() {
    const random = scatter(53)
    const panes = drawn(128, 128, windows)
    panes.repeat.set(3, 3)
    this.textures.push(panes)
    const shape = new THREE.BoxGeometry(1, 1, 1)
    for (let vertex = 8; vertex < 12; vertex++) shape.attributes.uv!.setXY(vertex, 0.0104, 0.0104)
    const blocks = new THREE.InstancedMesh(
      shape,
      new THREE.MeshStandardMaterial({ map: panes, roughness: 0.7, metalness: 0.1 }),
      96,
    )
    const place = new THREE.Object3D()
    const tint = new THREE.Color()
    const tones = ['#B9AE9D', '#A8A297', '#A39D95', '#B5A58F', '#9A948B']
    const footprints: [number, number, number][] = []
    let placed = 0
    while (placed < blocks.count) {
      // Most are low and scattered; the last few stand tall and far off.
      const far = placed >= blocks.count - 22
      const around = far ? (-150 + random() * 120) * DEG : random() * Math.PI * 2
      const reach = far ? 420 + random() * 260 : 95 + random() ** 0.8 * 430
      const x = Math.cos(around) * reach
      const z = Math.sin(around) * reach
      if (this.taken(x, z, 22)) continue
      if (footprints.some(([bx, bz, half]) => Math.hypot(x - bx, z - bz) < half + 16)) continue
      const height = far ? 40 + random() * 46 : 9 + random() ** 2 * 20
      const wide = far ? 20 + random() * 10 : 12 + random() * 14
      const deep = far ? 16 + random() * 8 : 10 + random() * 10
      place.position.set(x, height / 2, z)
      place.scale.set(wide, height, deep)
      place.rotation.y = random() < 0.5 ? 0 : Math.PI / 2
      place.updateMatrix()
      blocks.setMatrixAt(placed, place.matrix)
      blocks.setColorAt(placed, tint.set(tones[placed % tones.length]!))
      footprints.push([x, z, Math.max(wide, deep) / 2 + 3])
      placed++
    }
    blocks.castShadow = true
    blocks.receiveShadow = true
    this.scene.add(blocks)
    return footprints
  }

  /** The canopy that covers the district, and the planting on and round the podium. */
  private buildPlanting(buildings: [number, number, number][]) {
    const random = scatter(7)
    const plan: Planting[] = []
    const kinds = ['canopy', 'canopy', 'canopy', 'canopy', 'ash', 'olive-b'] as const
    const sizes = { canopy: 0.72, ash: 2.9, 'olive-b': 2.8 }
    let wild = 0
    while (wild < 6500) {
      const around = random() * Math.PI * 2
      const reach = 44 + random() ** 0.7 * 620
      const x = Math.cos(around) * reach
      const z = Math.sin(around) * reach
      if (this.taken(x, z, 4)) continue
      if (buildings.some(([bx, bz, half]) => Math.abs(x - bx) < half && Math.abs(z - bz) < half)) {
        continue
      }
      const kind = kinds[Math.floor(random() * kinds.length)]!
      plan.push([kind, x, z, sizes[kind] * (0.75 + random() * 0.55)])
      wild++
    }
    // Street trees down the middle of the avenue.
    for (let z = 40; z > -700; z -= 13) plan.push(['ash', AVENUE.x, z, 1.5 + random() * 0.5, 0.07])
    // On the roof: palms round the pool, trees on the lawns, hedging along the front edge.
    const roof = PODIUM + 0.12
    for (const x of [-34, -27, -20, -13, -6])
      plan.push(['palm', x, 7.2, 0.62, roof], ['palm', x, 17.8, 0.62, roof])
    for (const [x, z] of [
      [28, -16],
      [38, -11],
      [41, 4],
      [39, 18],
      [26, 22],
      [28, 31],
      [-12, 21],
      [-2, 21],
    ] as const) {
      plan.push(['olive-b', x, z, 1.1 + random() * 0.5, roof])
    }
    const [from, to] = PODIUM_PLAN as [[number, number], [number, number]]
    for (let step = 0.02; step < 1; step += 0.036) {
      const x = from[0] + (to[0] - from[0]) * step
      const z = from[1] + (to[1] - from[1]) * step
      plan.push(['bushes', x, z - 1.4, 0.6, roof])
    }
    for (let z = -20; z < 46; z += 3.2) plan.push(['bushes', 44.8, z, 0.6, roof])
    this.plants = new Plants(plan)
    // Seen from above and far off, the leaves read darker and cooler than they do close to.
    this.plants.light.set('#B2C68C')
    this.plants.update()
    this.scene.add(this.plants.group)
  }

  /** The home on the chosen floor: the same plan as the house, with its walls finished. */
  private async load() {
    const [car] = await Promise.all([
      loadModel('tesla').catch(() => null),
      this.building.furnish(),
      this.sky.ready,
    ])
    if (this.disposed) return
    if (car) {
      const paintwork = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.28,
        metalness: 0.45,
      })
      // Two lanes each way under the railway. `lane` is the side of the road and its way along.
      const paints = ['#F4F4F6', '#B9BCC6', '#3A3D46', '#FFFFFF', '#7C8798', '#CFC6BA', '#44527A']
      this.traffic = Array.from({ length: 18 }, (_, index) => ({
        lane: index % 2 ? 1 : -1,
        start: index * 97,
        speed: 9 + ((index * 37) % 5),
      }))
      const cars = new THREE.InstancedMesh(tinted(car, carPaint), paintwork, this.traffic.length)
      const tint = new THREE.Color()
      this.traffic.forEach((_, index) => {
        cars.setColorAt(index, tint.set(paints[index % paints.length]!))
      })
      cars.castShadow = true
      cars.frustumCulled = false
      this.line.add(cars)
      this.cars = cars
    }
    // Built and drawn once out of sight, so the tower is not put together in the middle of a scroll.
    await this.renderer.compileAsync(this.scene, this.camera)
    await new Promise((done) => setTimeout(done, 60))
    if (this.disposed) return
    this.renderFrame(0)
    this.options.onReady()
    this.wake()
  }

  // ── Picking ─────────────────────────────────────────────────────────────

  /** The floor of the standing tower under a point of the canvas, if any. */
  private pick(clientX: number, clientY: number) {
    const bounds = this.options.canvas.getBoundingClientRect()
    this.raycaster.setFromCamera(
      new THREE.Vector2(
        ((clientX - bounds.left) / bounds.width) * 2 - 1,
        1 - ((clientY - bounds.top) / bounds.height) * 2,
      ),
      this.camera,
    )
    const { origin, direction } = this.raycaster.ray
    const ray = new THREE.Ray()
    const hit = new THREE.Vector3()
    let nearest = Number.POSITIVE_INFINITY
    let height = -1
    for (const { at, x0, x1, z0, z1 } of this.volumes) {
      // The ray in the part's own plan, where the part is a plain box.
      const [x, z] = offFloor(at, origin.x - CENTRE.x, origin.z - CENTRE.z)
      const [dx, dz] = offFloor(at, direction.x + at.e, direction.z + at.f)
      ray.origin.set(x, origin.y, z)
      ray.direction.set(dx, direction.y, dz)
      const volume = new THREE.Box3(
        new THREE.Vector3(x0, PODIUM, z0),
        new THREE.Vector3(x1, TOP, z1),
      )
      if (!ray.intersectBox(volume, hit)) continue
      const gap = hit.distanceToSquared(ray.origin)
      if (gap < nearest) {
        nearest = gap
        height = hit.y
      }
    }
    if (height < 0) return null
    return THREE.MathUtils.clamp(Math.floor((height - PODIUM) / STEP), 0, FLOORS - 1)
  }

  /** Marks the floor under the pointer and tells the page, which hangs its number there. */
  private point(event: PointerEvent) {
    const { canvas } = this.options
    const floor = this.pick(event.clientX, event.clientY)
    const bounds = canvas.getBoundingClientRect()
    this.building.mark(floor ?? this.floor)
    this.options.onHover(
      floor === null
        ? null
        : { floor: floor + 1, x: event.clientX - bounds.left, y: event.clientY - bounds.top },
    )
    canvas.style.cursor = floor === null ? '' : 'pointer'
    this.wake()
  }

  /** The home of the open floor under a point of the canvas, if any. */
  private pickFlat(clientX: number, clientY: number) {
    const bounds = this.options.canvas.getBoundingClientRect()
    this.raycaster.setFromCamera(
      new THREE.Vector2(
        ((clientX - bounds.left) / bounds.width) * 2 - 1,
        1 - ((clientY - bounds.top) / bounds.height) * 2,
      ),
      this.camera,
    )
    const height = PODIUM + this.level * STEP + 1.3
    const hit = this.raycaster.ray.intersectPlane(
      new THREE.Plane(new THREE.Vector3(0, 1, 0), -height),
      new THREE.Vector3(),
    )
    if (!hit) return null
    const found = HOMES.findIndex(({ unit, at }) => {
      const [x, z] = offFloor(at, hit.x - CENTRE.x, hit.z - CENTRE.z)
      return unit.spaces.some(
        ({ rect: [x0, z0, x1, z1] }) => x >= x0 && x <= x1 && z >= z0 && z <= z1,
      )
    })
    return found < 0 ? null : found
  }

  private onPointerDown = (event: PointerEvent) => {
    this.drag = { x: event.clientX, y: event.clientY, moved: 0 }
    this.options.canvas.setPointerCapture(event.pointerId)
    if (this.mode === 'outside') this.options.onHover(null)
  }

  private onPointerMove = (event: PointerEvent) => {
    if (this.drag) {
      const dx = event.clientX - this.drag.x
      const dy = event.clientY - this.drag.y
      this.drag = {
        x: event.clientX,
        y: event.clientY,
        moved: this.drag.moved + Math.hypot(dx, dy),
      }
      if (this.mode === 'inside') {
        this.look.yaw += dx * 0.22 * DEG
        this.look.pitch = THREE.MathUtils.clamp(this.look.pitch + dy * 0.16 * DEG, -0.6, 0.6)
      } else if (this.mode === 'floor') {
        this.squaring = false
        this.azimuth = THREE.MathUtils.clamp(this.azimuth - dx * 0.2, -80, 80)
      } else if (this.mode === 'outside') {
        this.orbit.azimuth -= dx * 0.2
        this.orbit.elevation = THREE.MathUtils.clamp(this.orbit.elevation + dy * 0.12, 6, 44)
      }
      this.wake()
      return
    }
    if (event.pointerType === 'touch') return
    if (this.mode === 'outside') this.point(event)
    if (this.mode !== 'floor') return
    const flat = this.pickFlat(event.clientX, event.clientY)
    this.building.highlight(flat === this.flat ? null : flat)
    this.options.canvas.style.cursor = flat === null ? '' : 'pointer'
    this.wake()
  }

  private onPointerUp = (event: PointerEvent) => {
    const tapped = this.drag && this.drag.moved < 6
    this.drag = null
    if (!tapped) return
    if (this.mode === 'outside') {
      const floor = this.pick(event.clientX, event.clientY)
      if (floor !== null) this.options.onPick(floor + 1)
    }
    if (this.mode !== 'floor') return
    const flat = this.pickFlat(event.clientX, event.clientY)
    if (flat === null) return
    if (flat === this.flat) this.enter()
    else this.focusOn(flat)
  }

  private onPointerLeave = () => {
    this.drag = null
    this.options.canvas.style.cursor = ''
    if (this.mode === 'floor') this.building.highlight(null)
    if (this.mode === 'outside') {
      this.building.mark(this.floor)
      this.options.onHover(null)
    }
    this.wake()
  }

  private onKeyDown = (event: KeyboardEvent) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key
    if (!STEERING.has(key) || event.metaKey || event.ctrlKey || event.altKey) return
    event.preventDefault()
    if (this.mode === 'inside') this.keys.add(key)
    else if (key.startsWith('Arrow')) {
      const turn = key === 'ArrowLeft' ? -8 : key === 'ArrowRight' ? 8 : 0
      if (this.mode === 'outside') this.orbit.azimuth += turn
      else if (this.mode === 'floor') {
        this.squaring = false
        this.azimuth = THREE.MathUtils.clamp(this.azimuth + turn, -80, 80)
      }
    }
    this.wake()
  }

  private onKeyUp = (event: KeyboardEvent) => {
    this.keys.delete(event.key.length === 1 ? event.key.toLowerCase() : event.key)
  }

  // ── Walking ─────────────────────────────────────────────────────────────

  private get walk() {
    return this.walks.get(HOMES[this.flat]!.unit)!
  }

  /** What the keys and the on-screen buttons ask for between them. */
  private get steering(): Steer {
    const held = (...names: string[]) => (names.some((name) => this.keys.has(name)) ? 1 : 0)
    return {
      ahead: held('w', 'ArrowUp') - held('s', 'ArrowDown') + this.pad.ahead,
      aside: held('d') - held('a') + this.pad.aside,
      turn: held('q', 'ArrowLeft') - held('e', 'ArrowRight') + this.pad.turn,
    }
  }

  /** The way the tour faces where it has got to, as a turn in the scene. */
  private touring() {
    const { at } = HOMES[this.flat]!
    const { curve, length } = this.walk
    const point = curve.getPointAt(this.along)
    // Eyes on where the walk is going, not along the step being taken: the head turns
    // before the feet do, and never snaps round at the end of a room.
    const ahead = curve.getPointAt((this.along + 1.5 / length) % 1).sub(point)
    if (ahead.lengthSq() < 0.04) ahead.copy(curve.getTangentAt(this.along))
    return Math.atan2(at.a * ahead.x + at.c * ahead.z, at.b * ahead.x + at.d * ahead.z)
  }

  /** Where the walker stands in the home's own plan, and the way faced in the scene. */
  private standing() {
    const point = this.feet ?? this.walk.curve.getPointAt(this.along)
    return { x: point.x, z: point.z, heading: (this.feet ? 0 : this.touring()) + this.look.yaw }
  }

  /** Moves the walker as steered. Says whether anything was asked for. */
  private step(dt: number) {
    const { ahead, aside, turn } = this.steering
    if (!ahead && !aside && !turn) return false
    if (!this.feet) {
      // The first step leaves the tour where it had got to, facing the way it faced.
      const { x, z, heading } = this.standing()
      this.feet = { x, z }
      this.look.yaw = heading
      this.walking = false
      this.emit()
    }
    this.look.yaw += turn * TURN_SPEED * dt
    if (!ahead && !aside) return true
    const { at } = HOMES[this.flat]!
    const pace = (STEP_SPEED * dt) / Math.max(1, Math.hypot(ahead, aside))
    const sin = Math.sin(this.look.yaw)
    const cos = Math.cos(this.look.yaw)
    // Forwards is the way faced, and to the right of that is -x when facing +z.
    const [dx, dz] = offFloor(
      at,
      (sin * ahead - cos * aside) * pace + at.e,
      (cos * ahead + sin * aside) * pace + at.f,
    )
    this.feet = this.reach(this.feet, dx, dz)
    return true
  }

  /** Where a step ends: pushed back out of any wall it meets, and never outside the rooms. */
  private reach(from: { x: number; z: number }, dx: number, dz: number) {
    let x = from.x + dx
    let z = from.z + dz
    for (let pass = 0; pass < 2; pass++) {
      for (const { ax, az, bx, bz, half } of this.walk.blocks) {
        const lx = bx - ax
        const lz = bz - az
        const far = THREE.MathUtils.clamp(
          ((x - ax) * lx + (z - az) * lz) / (lx * lx + lz * lz),
          0,
          1,
        )
        const px = x - (ax + lx * far)
        const pz = z - (az + lz * far)
        const gap = Math.hypot(px, pz)
        const clear = half + GIRTH
        if (gap >= clear || gap < 1e-6) continue
        x += (px / gap) * (clear - gap)
        z += (pz / gap) * (clear - gap)
      }
    }
    return this.roomAt(x, z) < 0 ? from : { x, z }
  }

  private roomAt(x: number, z: number) {
    return HOMES[this.flat]!.unit.spaces.findIndex(
      ({ rect: [x0, z0, x1, z1] }) => x >= x0 && x <= x1 && z >= z0 && z <= z1,
    )
  }

  /** Tells the page where the walker is, and which room that is when it changes. */
  private report() {
    const { at } = HOMES[this.flat]!
    const { x, z, heading } = this.standing()
    // The way faced, back in the home's own plan, where the page draws its small map.
    const [fx, fz] = offFloor(at, Math.sin(heading) + at.e, Math.cos(heading) + at.f)
    this.options.onStep(this.flat, x, z, Math.atan2(fx, fz))
    const room = this.roomAt(x, z)
    if (room === this.room) return
    this.room = room
    this.emit()
  }

  // ── Camera ──────────────────────────────────────────────────────────────

  /** The middle of a home, on the ground under the tower. */
  private over(flat: number) {
    const { unit, at } = HOMES[flat]!
    const [x, z] = onFloor(at, unit.w / 2, unit.d / 2)
    return new THREE.Vector3(CENTRE.x + x, 0, CENTRE.z + z)
  }

  /** The whole tower, from far enough back for its full height. It sways a little when left. */
  private outsidePose(): Pose {
    const sway = this.reduced.matches || this.drag ? 0 : Math.sin(this.time * 0.11) * 7
    const azimuth = (this.orbit.azimuth + sway) * DEG
    const elevation = this.orbit.elevation * DEG
    const half = Math.tan((ABOVE_FOV * DEG) / 2)
    const wide = this.camera.aspect > 1.25
    const distance = Math.max(108 / half, 66 / (half * this.camera.aspect))
    // The tower stands clear of the words: to the right on a wide screen, below on a tall one.
    const target = new THREE.Vector3(CENTRE.x, wide ? 68 : 66 + distance * half * 0.24, CENTRE.z)
    if (wide) {
      target.addScaledVector(
        new THREE.Vector3(Math.cos(azimuth), 0, -Math.sin(azimuth)),
        -distance * half * this.camera.aspect * 0.2,
      )
    }
    const position = target
      .clone()
      .add(
        new THREE.Vector3(
          Math.sin(azimuth) * Math.cos(elevation),
          Math.sin(elevation),
          Math.cos(azimuth) * Math.cos(elevation),
        ).multiplyScalar(distance),
      )
    return { position, target, fov: ABOVE_FOV }
  }

  /** The side a home is seen from so that its outside wall is at the top, as on its plan. */
  private bearing(flat: number) {
    const { at } = HOMES[flat]!
    return Math.atan2(at.c, at.d)
  }

  /** Looking down on the chosen home, from near enough to read its rooms. */
  private planPose(): Pose {
    const azimuth = this.facing + this.azimuth * DEG
    const tilt = 64 * DEG
    const half = Math.tan((ABOVE_FOV * DEG) / 2)
    const wide = half * this.camera.aspect
    const distance = Math.max(6.8 / half, 8 / wide)
    const target = new THREE.Vector3(this.spot.x, PODIUM + this.level * STEP + 1, this.spot.z)
    const position = target
      .clone()
      .add(
        new THREE.Vector3(
          Math.sin(azimuth) * Math.cos(tilt),
          Math.sin(tilt),
          Math.cos(azimuth) * Math.cos(tilt),
        ).multiplyScalar(distance),
      )
    return { position, target, fov: ABOVE_FOV }
  }

  /** A point of the walked home's own plan, in the scene. */
  private inFlat(x: number, y: number, z: number) {
    const [px, pz] = onFloor(HOMES[this.flat]!.at, x, z)
    return new THREE.Vector3(CENTRE.x + px, PODIUM + this.level * STEP + y, CENTRE.z + pz)
  }

  private insidePose(): Pose {
    const { x, z, heading } = this.standing()
    const position = this.inFlat(x, EYE, z)
    const reach = Math.cos(this.look.pitch) * 4
    const target = new THREE.Vector3(
      position.x + Math.sin(heading) * reach,
      position.y - 0.2 - Math.sin(this.look.pitch) * 4,
      position.z + Math.cos(heading) * reach,
    )
    return { position, target, fov: INSIDE_FOV }
  }

  /** Shadows cover the whole site from outside, one floor when it is open, and one home inside it. */
  private aimSun() {
    const far = this.mode === 'outside'
    const home = this.mode === 'inside'
    const span = far ? 190 : home ? 16 : 40
    const { unit } = HOMES[this.flat]!
    const centre = far
      ? new THREE.Vector3(0, 40, 10)
      : home
        ? this.inFlat(unit.w / 2, 1, unit.d / 2)
        : new THREE.Vector3(CENTRE.x, PODIUM + this.level * STEP + 1, CENTRE.z)
    const shadow = this.sun.shadow.camera
    if (shadow.right !== span) {
      shadow.left = -span
      shadow.right = span
      shadow.top = span
      shadow.bottom = -span
      shadow.near = 1
      shadow.far = 700
      shadow.updateProjectionMatrix()
    }
    this.sun.target.position.copy(centre)
    this.sun.position.copy(centre).add(new THREE.Vector3(-150, 210, 90))
  }

  private resize() {
    const { canvas } = this.options
    if (!canvas.clientWidth || !canvas.clientHeight) return
    this.renderer.setSize(canvas.clientWidth, canvas.clientHeight, false)
    this.composer.setSize(canvas.clientWidth, canvas.clientHeight)
    this.camera.aspect = canvas.clientWidth / canvas.clientHeight
    this.wake()
  }

  private start() {
    if (this.disposed || this.frame || !this.shown) return
    this.last = performance.now()
    this.frame = requestAnimationFrame(this.tick)
  }

  private tick = (now: number) => {
    this.frame = 0
    if (this.disposed) return
    const dt = THREE.MathUtils.clamp((now - this.last) / 1000, 0, 0.05)
    this.last = now
    const moving = this.renderFrame(dt)
    if (this.visible && moving) this.start()
  }

  /** Draws one frame and says whether another is needed. */
  private renderFrame(dt: number) {
    const still = this.reduced.matches
    if (!still) this.time += dt

    const moving = this.mode === 'in' || this.mode === 'out' ? this.mode : null
    if (moving) {
      this.progress = still ? 1 : Math.min(1, this.progress + dt / SECONDS[moving])
      // Once the camera is back above the home, its ceiling comes off again.
      if (moving === 'out' && this.progress > 0.3) this.building.occupy(null)
      if (this.progress >= 1) {
        this.mode = NEXT[moving]
        this.emit()
      }
    }
    let steered = false
    if (this.mode === 'inside') {
      steered = this.step(dt)
      if (this.walking) this.along = (this.along + (dt * TOUR_SPEED) / this.walk.length) % 1
    }
    // Between floors the open floor rides up or down like a lift. Inside, the tower stands
    // whole round the home, so the next floor is a cut.
    const outside = this.mode === 'outside'
    const riding = !outside && this.mode !== 'inside' && Math.abs(this.floor - this.level) > 0.002
    this.level =
      riding && !still
        ? this.level + (this.floor - this.level) * (1 - Math.exp(-dt * 4))
        : this.floor
    // The camera eases across to the chosen home, and the floor turns square to it.
    const pull = still ? 1 : 1 - Math.exp(-dt * 4.5)
    this.spot.lerp(this.over(this.flat), pull)
    const round = this.bearing(this.flat) - this.facing
    this.facing += Math.atan2(Math.sin(round), Math.cos(round)) * pull
    if (this.squaring) {
      this.azimuth *= 1 - pull
      this.squaring = Math.abs(this.azimuth) > 0.05
    }
    const ease = inOut(this.progress)
    const open = outside || this.mode === 'inside' ? 0 : 1
    const built = !outside
    if (open !== this.cutAt.open || this.level !== this.cutAt.level || built !== this.cutAt.built) {
      this.building.cut(this.level, open, built)
      this.cutAt = { level: this.level, open, built }
    }
    this.building.naming = this.mode === 'in' ? 1 - ease : this.mode === 'out' ? ease : open
    this.aimSun()

    let pose = outside ? this.outsidePose() : this.planPose()
    if (this.mode !== 'floor' && !outside) {
      const inside = this.insidePose()
      const k = this.mode === 'inside' ? 1 : this.mode === 'in' ? ease : 1 - ease
      // The way in is a curve that ends on the walk: down over the home's outside wall.
      const way = this.inFlat(this.walk.door, EYE + 7, -9)
      pose = {
        position: pose.position
          .multiplyScalar((1 - k) ** 2)
          .addScaledVector(way, 2 * (1 - k) * k)
          .addScaledVector(inside.position, k ** 2),
        target: pose.target.lerp(inside.target, k ** 2),
        fov: THREE.MathUtils.lerp(ABOVE_FOV, INSIDE_FOV, k ** 2),
      }
    }
    this.camera.position.copy(pose.position)
    // A walker can stand a hand's width from a wall, which must not be cut open by the lens.
    // Outside it starts further off: over a view this deep, a close lens leaves too little depth
    // to tell the railway's bed from its deck, or the roads from the ground, and they flicker.
    this.camera.near = this.mode === 'inside' ? 0.1 : outside ? 20 : this.mode === 'floor' ? 2 : 0.2
    this.camera.fov = pose.fov
    this.camera.lookAt(pose.target)
    this.camera.updateProjectionMatrix()
    this.camera.updateMatrixWorld()
    if (this.mode === 'inside') this.report()

    if (this.cars) {
      const place = new THREE.Object3D()
      this.traffic.forEach(({ lane, start, speed }, index) => {
        const run = ((start + this.time * speed) % 1400) - 700
        place.position.set(lane * run, 0.07, lane * (index % 4 < 2 ? 4 : 7.8))
        place.rotation.y = (lane * Math.PI) / 2
        place.updateMatrix()
        this.cars!.setMatrixAt(index, place.matrix)
      })
      this.cars.instanceMatrix.needsUpdate = true
    }
    this.train.position.x = ((this.time * 13) % 1500) - 750
    if (this.plants) this.plants.time.value = this.time
    this.sky.update(
      {
        hour: 0,
        towards: this.sun.position.clone().sub(this.sun.target.position).normalize(),
        fade: 1,
      },
      this.camera,
    )
    this.sky.light(this.scene, 0, 1)
    const within = this.mode === 'inside'
    this.indoors = within ? Math.min(1, this.indoors + (still ? 1 : dt / 0.7)) : 0
    this.shade.intensity = within ? 0.22 : 0.5
    if (within) {
      // Under a ceiling the open sky cannot reach the room, so it lights it less.
      this.scene.environmentIntensity *= 0.5
      this.contact.blendIntensity = this.indoors
      this.composer.render(dt)
    } else this.renderer.render(this.scene, this.camera)

    const settled = !this.dirty
    this.dirty = false
    // With less motion asked for, it draws only when something has changed.
    const walking = this.mode === 'inside' && this.walking
    return still ? !settled || Boolean(moving) || riding || walking || steered : true
  }
}
