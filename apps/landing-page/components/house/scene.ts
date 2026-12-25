import * as THREE from 'three'
import { buildWall, type Footprint, furnish } from './build'
import { filmGrade } from './grade'
import {
  BALCONY,
  DIMS_LEFT,
  DIMS_TOP,
  doorSwings,
  HOUSE,
  ITEMS,
  LAMPS,
  REAL,
  ROOMS,
  STAIR,
  TERRACE_RAIL,
  UPPER,
  UPPER_ITEMS,
  UPPER_LAMPS,
  UPPER_WALLS,
  WALK_PATH,
  WALLS,
} from './layout'
import { loadModel, loadTexture, tinted, worldMapped } from './models'
import { Services } from './services'
import { Site } from './site'
import { Sky, scatter } from './sky'

// Brand colours (wiki/brand/metasiti-theme.md). Bark draws walls on plans, walnut doors.
const NIGHT = '#2B1D14'
const IRIS = '#7A4A2B'
const OAK = '#DDB49A'
const LEAF = '#46724B'
// Walls stand as plain plaster (the theme: no wood walls); the cut tops read as a warm grey.
const PLASTER_WALL = '#E3D9CC'
const CAP = '#8F7965'
const FLOOR = '#F3EBE0'

// The finished house: rendered walls below, oak boards above, a slate roof. The boards and
// slates are photographs laid over these, so the colours here are the light they are seen in.
const RENDER = '#F4F1EC'
const TIMBER = '#D9BFA6'
const SLATE = '#4A4643'
/** The floors of the finished house: oak boards. */
const BOARDS = '#C9A27C'
/** A window of the finished house by day: dark, with the sky lying across it. */
const PANE = '#35404E'
/**
 * Where the sun stands over the finished house at each hour: in front and to one side, so
 * it rakes the walls the camera sees and the roof and terrace throw shade down them.
 */
const SITE_SUN = [
  [-9, 11, 11],
  [-14, 4.2, 9],
  [-9, 12, -4],
] as const

/**
 * The three lights of the brand's Light page: soft daylight, a low warm sun with
 * the lamps coming on, and every lamp on with blue outside. `behind` is the sheet
 * the model stands on; `leaf` is the daylight left on the trees round the finished house.
 */
const LIGHTS = [
  {
    sun: '#FFFFFF',
    sunPower: 2.05,
    sunAt: [-12.5, 12, -3],
    sky: '#FFFFFF',
    earth: '#EAE1D6',
    skyPower: 1.8,
    wall: PLASTER_WALL,
    wallOpacity: 0.42,
    cap: CAP,
    floor: FLOOR,
    shade: NIGHT,
    shadePower: 0.32,
    lamp: 0,
    behind: '#EAE1D6',
    leaf: '#FFFFFF',
  },
  {
    sun: '#FFAE78',
    sunPower: 1.75,
    sunAt: [-15, 4.6, -6],
    sky: '#F2C9A0',
    earth: '#B08A68',
    skyPower: 1.2,
    wall: '#E2C3A2',
    wallOpacity: 0.5,
    cap: '#7D6A5A',
    floor: '#F4D6C6',
    shade: '#6A5646',
    shadePower: 0.36,
    lamp: 0.45,
    behind: '#C9A98A',
    leaf: '#C9A58C',
  },
  {
    sun: '#9FB2C8',
    sunPower: 0.5,
    sunAt: [-9, 12, -4],
    sky: '#2A4058',
    earth: '#16283A',
    skyPower: 1.15,
    wall: '#4A5E73',
    wallOpacity: 0.6,
    cap: '#2B1D14',
    floor: '#EBC8AC',
    shade: '#0F1C29',
    shadePower: 0.5,
    lamp: 1,
    behind: '#1E3247',
    leaf: '#23384D',
  },
] as const

const DEG = Math.PI / 180
const ORBIT_FOV = 16
const WALK_FOV = 62

/**
 * Both framings are measured off the design's own pictures, so the live model
 * lands exactly where the still image sat. `fit` is the stretch of ground, in
 * metres, that has to fit inside the frame; `anchor` is the point at its centre.
 */
const PLAN_VIEW = { anchor: new THREE.Vector3(5.67, 0, 4.98), fit: [13.67, 12.05] as const }
const MODEL_VIEW = {
  azimuth: 38.8,
  elevation: 34,
  /** Top of the walls at the middle of the home, and where it sits from the frame centre (m). */
  pivot: new THREE.Vector3(6, HOUSE.wallHeight, 4.5),
  shift: [-0.156, 1.56] as const,
  fit: [15.67, 13.4] as const,
}

/** The finished house in its plot, from low to the south-east, with the sky over the roof. */
const SITE_VIEW = {
  azimuth: 40,
  elevation: 3,
  fov: 34,
  anchor: new THREE.Vector3(6.5, 0, 9.5),
  fit: [21, 15.5] as const,
}
/** The last look: higher and further round, the whole plot in view. */
const AERIAL_VIEW = {
  azimuth: 58,
  elevation: 17,
  fov: 30,
  anchor: new THREE.Vector3(5, 0, 8),
  fit: [36, 23] as const,
}

const PLAN_PX_PER_M = 160
const PLAN_BOUNDS = { x0: -1.6, z0: -1.6, x1: 13, z1: 11.4 }

/** The drawing's pens: the brand's plan, with bark walls and walnut doors. */
const INK = {
  paper: '#EAE1D6',
  wall: NIGHT,
  furniture: 'rgba(43, 29, 20, 0.72)',
  swing: 'rgba(217, 183, 142, 0.5)',
  door: IRIS,
  text: NIGHT,
}
const LINE = 0.02
/** The daylight inside the finished house. */
const ROOM = new THREE.Color('#FFEFDC')

/**
 * Trowelled render: slow blotches about a mid grey, so it only varies a wall's colour. The grain
 * is faint, because from inside a room a stronger one reads as noise on the wall.
 */
function plaster() {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  if (context) {
    const random = scatter(7)
    context.fillStyle = '#808080'
    context.fillRect(0, 0, size, size)
    for (let blot = 0; blot < 70; blot++) {
      const x = random() * size
      const y = random() * size
      const reach = 18 + random() * 46
      const tone = random() < 0.5 ? '0, 0, 0' : '255, 255, 255'
      // Drawn again past each edge, so the tile meets itself.
      for (const dx of [-size, 0, size]) {
        for (const dy of [-size, 0, size]) {
          const fill = context.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, reach)
          fill.addColorStop(0, `rgba(${tone}, 0.022)`)
          fill.addColorStop(1, `rgba(${tone}, 0)`)
          context.fillStyle = fill
          context.fillRect(x + dx - reach, y + dy - reach, reach * 2, reach * 2)
        }
      }
    }
    const image = context.getImageData(0, 0, size, size)
    for (let at = 0; at < image.data.length; at += 4) {
      const grain = (random() - 0.5) * 4
      for (let channel = 0; channel < 3; channel++) image.data[at + channel]! += grain
    }
    context.putImageData(image, 0, 0)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.anisotropy = 8
  return texture
}

type Rect = { x: number; y: number; w: number; h: number }
type Sheet = {
  canvas: HTMLCanvasElement
  texture: THREE.CanvasTexture
  material: THREE.MeshBasicMaterial
}

/** One moment of the film: where the home is in its story, and how the camera sees it. */
export type Shot = {
  /** 0 is the flat plan seen from above, 1 is the raised model. */
  raise: number
  /** Degrees the model has turned from its opening corner. */
  turn: number
  /** 0 is outside looking in, 1 is standing in the room. */
  inside: number
  /** How far round the walk, in laps. */
  walk: number
  /** 0 day, 1 dusk, 2 night, and anything between. */
  light: number
  /** 1 lifts the camera for the last look over the whole plot. */
  lift: number
  /** 1 has the upper floor and roof on; 0 has them lifted away to show the rooms. */
  top: number
  /** 0 is the model on its sheet, 1 is the finished house in its plot. */
  site: number
  /** 1 has the car parked on the forecourt. */
  drive: number
  /** 1 moves the view of the rooms clear of the hero's words. */
  aside: number
  /** 0 to 1 runs the wiring and pipes in, with the house thinned to a ghost round them. */
  wire: number
  /** 0 to 1 draws the plan, a wall at a time and then its openings, furniture and names. */
  drawn: number
}
const SHOT_KEYS = [
  'raise',
  'turn',
  'inside',
  'walk',
  'light',
  'lift',
  'top',
  'site',
  'drive',
  'aside',
  'wire',
  'drawn',
] as const

export type HouseSceneOptions = {
  canvas: HTMLCanvasElement
  /** The box the home is fitted to. The canvas is the whole stage, so nothing clips as it turns. */
  frame: HTMLElement
  onReady: () => void
  /** Called once every moment of the film has been drawn, out of sight. */
  onWarm: () => void
}

/** Moments that between them draw everything in the film. */
const WARM: Partial<Shot>[] = [
  { raise: 1, top: 1, site: 1, inside: 0, light: 0, drive: 1, lift: 1 },
  // Half faded, things are drawn as see-through, which is a different build of each material.
  { raise: 1, top: 1, site: 0.5, inside: 0, light: 0, drive: 1, lift: 1 },
  { raise: 1, top: 0, site: 0, inside: 0, light: 0, lift: 0 },
  { raise: 1, top: 1, site: 0, inside: 0, light: 0, lift: 0, wire: 1 },
  { raise: 0, top: 0, site: 0, inside: 0, light: 0, lift: 0 },
  { raise: 1, top: 0, site: 0, inside: 1, light: 0, lift: 0 },
  { raise: 1, top: 1, site: 1, inside: 0, light: 1, drive: 1, lift: 0 },
  { raise: 1, top: 1, site: 0.5, inside: 0, light: 1, drive: 1, lift: 1 },
  { raise: 1, top: 1, site: 1, inside: 0, light: 2, drive: 1, lift: 1 },
]

export class HouseScene {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(ORBIT_FOV, 1, 0.05, 2400)
  private base = new THREE.Group()
  private raised = new THREE.Group()
  private walls: THREE.Group[] = []
  private furniture = new THREE.Group()
  private upper = new THREE.Group()
  /** Everything in the upper floor and roof that fades as they lift away. */
  private lid: { material: THREE.Material; full: number }[] = []
  private upperWallMaterial: THREE.MeshStandardMaterial
  private roofMaterial = new THREE.MeshStandardMaterial({ color: CAP, roughness: 0.7 })
  private glassMaterial = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    emissive: '#FFC27D',
    emissiveIntensity: 0,
    transparent: true,
    opacity: 0.3,
    roughness: 0.1,
    depthWrite: false,
  })
  /** The upper floor's windows. `full` is how solid they are with the lid fully on. */
  private upperGlass = { material: this.glassMaterial.clone(), full: 0.3 }
  private plaster = plaster()
  private upperLamps: THREE.PointLight[] = []
  private fog = new THREE.FogExp2('#FBF7F1', 0)
  private backdrop: Sky
  private site = new Site()
  private services = new Services()
  private grade: (amount: number) => void
  /** How far the photographed boards and slates have come in over the model's flat colours. */
  private dressed = { value: 0 }
  private wallMaterial: THREE.MeshStandardMaterial
  private capMaterial: THREE.MeshStandardMaterial
  private floorMaterial: THREE.MeshStandardMaterial
  private slabMaterial: THREE.MeshStandardMaterial
  private lampMaterial = new THREE.MeshStandardMaterial({ color: '#FFFFFF', emissive: '#FFC27D' })
  private shadeMaterial = new THREE.ShadowMaterial({ color: NIGHT, opacity: 0.32 })
  private sun = new THREE.DirectionalLight('#FFFFFF', 2.05)
  private sky = new THREE.HemisphereLight('#FFFFFF', '#EAE1D6', 1.8)
  private lamps: THREE.PointLight[] = []
  private sheet!: Sheet
  private path: THREE.CatmullRomCurve3
  private footprints: Footprint[] = []

  /** Where the film has been asked to be, and where the home has eased to so far. */
  private goal: Shot = {
    raise: 0,
    turn: 0,
    inside: 0,
    walk: 0,
    light: 0,
    lift: 0,
    top: 0,
    site: 0,
    drive: 0,
    aside: 0,
    wire: 0,
    drawn: 1,
  }
  private now: Shot = { ...this.goal }
  /** While the house is lent out: where it goes back to, and what the film has asked for meanwhile. */
  private lent: {
    parent: ParentNode | null
    before: ChildNode | null
    frame: HTMLElement
    label: string | null
    shot: Shot
    covered: boolean
  } | null = null
  private orbit = { azimuth: 0, elevation: 0 }
  private yaw = 0
  private readyAt = 0
  /** When the film last moved, and how far through its idle sway the camera is. */
  private movedAt = 0
  private swayed = 0
  private calm = 0
  private drag: { x: number; y: number; id: number } | null = null
  private visible = true
  /** Set while something opaque covers the picture. */
  private covered = false
  /** What the shadows were last drawn for. Nothing that throws one has moved while it matches. */
  private shaded = ''
  private frame = 0
  private last = 0
  private disposed = false
  private reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  private resizeObserver: ResizeObserver
  private viewObserver: IntersectionObserver

  constructor(private options: HouseSceneOptions) {
    const { canvas } = options
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.shadowMap.autoUpdate = false
    this.grade = filmGrade(this.renderer)
    this.backdrop = new Sky(this.renderer)

    this.wallMaterial = new THREE.MeshStandardMaterial({
      color: PLASTER_WALL,
      transparent: true,
      opacity: 0.42,
      emissive: PLASTER_WALL,
      emissiveIntensity: 0.12,
      roughness: 0.35,
      depthWrite: false,
    })
    this.upperWallMaterial = worldMapped(
      this.wallMaterial.clone(),
      loadTexture('oak'),
      '#A37554',
      3.2,
      this.dressed,
    )
    worldMapped(this.roofMaterial, loadTexture('slate'), '#787B78', 2.4, this.dressed)
    worldMapped(this.wallMaterial, this.plaster, '#808080', 2.6, this.dressed)
    this.capMaterial = new THREE.MeshStandardMaterial({ color: CAP, roughness: 0.6 })
    this.floorMaterial = worldMapped(
      new THREE.MeshStandardMaterial({ color: FLOOR, roughness: 0.95 }),
      loadTexture('oak'),
      '#A37554',
      2.4,
      this.dressed,
    )
    this.slabMaterial = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.9 })

    this.path = new THREE.CatmullRomCurve3(
      WALK_PATH.map(([x, z]) => new THREE.Vector3(x, 1.5, z)),
      true,
      'catmullrom',
      0.5,
    )

    this.buildLights()
    this.buildShell()
    this.buildUpper()
    this.buildPlanSheet()
    this.scene.fog = this.fog
    this.scene.add(
      this.base,
      this.raised,
      this.upper,
      this.services.group,
      this.backdrop.group,
      this.site.group,
    )
    this.raised.add(this.furniture)
    // The lights stay out of the groups that come and go: a change in how many there are has
    // every material built again, which stops the page for seconds.
    this.scene.add(...this.upperLamps, ...this.site.lights)

    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.resizeObserver.observe(canvas)
    this.resizeObserver.observe(options.frame)
    this.viewObserver = new IntersectionObserver(
      ([entry]) => {
        this.visible = Boolean(entry?.isIntersecting)
        if (this.visible) this.start()
      },
      { rootMargin: '120px' },
    )
    this.viewObserver.observe(canvas)

    canvas.addEventListener('pointerdown', this.onPointerDown)
    canvas.addEventListener('pointermove', this.onPointerMove)
    canvas.addEventListener('pointerup', this.onPointerUp)
    canvas.addEventListener('pointercancel', this.onPointerUp)
    canvas.addEventListener('keydown', this.onKeyDown)

    this.resize()
    this.loadFurniture()
  }

  /**
   * Moves the film to this moment. The film has already eased its way here, and it moves the
   * frame the home sits in too, so easing again would have the camera trail its own picture.
   */
  setShot(shot: Shot) {
    if (this.lent) this.lent.shot = shot
    else this.show(shot)
  }

  /** Stops drawing while something opaque covers the picture. */
  cover(covered: boolean) {
    if (this.lent) this.lent.covered = covered
    else this.hide(covered)
  }

  /**
   * Hands the house to another part of the page while the film is out of sight. The picture
   * moves into `host` and the home is fitted to `frame`. What the film asks for meanwhile is
   * kept, and shown when the house is given back.
   */
  lend(host: HTMLElement, frame: HTMLElement, label: string) {
    const { canvas } = this.options
    this.lent = {
      parent: canvas.parentNode,
      before: canvas.nextSibling,
      frame: this.options.frame,
      label: canvas.getAttribute('aria-label'),
      shot: this.goal,
      covered: this.covered,
    }
    host.append(canvas)
    canvas.setAttribute('aria-label', label)
    this.fitTo(frame)
    this.hide(false)
  }

  giveBack() {
    const { lent } = this
    if (!lent) return
    this.lent = null
    const { canvas } = this.options
    if (lent.parent?.isConnected) lent.parent.insertBefore(canvas, lent.before)
    if (lent.label) canvas.setAttribute('aria-label', lent.label)
    this.fitTo(lent.frame)
    this.hide(lent.covered)
    this.show(lent.shot)
  }

  /** The point on the ground floor under a place in the window, in the plan's metres. */
  floorAt(clientX: number, clientY: number): [number, number] | null {
    const box = this.options.canvas.getBoundingClientRect()
    const ray = new THREE.Raycaster()
    ray.setFromCamera(
      new THREE.Vector2(
        ((clientX - box.left) / box.width) * 2 - 1,
        1 - ((clientY - box.top) / box.height) * 2,
      ),
      this.camera,
    )
    const hit = ray.ray.intersectPlane(
      new THREE.Plane(new THREE.Vector3(0, 1, 0), 0),
      new THREE.Vector3(),
    )
    return hit ? [hit.x, hit.z] : null
  }

  /** Moves the house to this moment for whoever has it: the film, or the part of the page it is lent to. */
  show(shot: Shot) {
    if (SHOT_KEYS.some((key) => shot[key] !== this.goal[key])) this.movedAt = performance.now()
    this.goal = shot
    // Nothing has been seen before the furniture is in, so there is nothing to ease from.
    if (!this.readyAt) this.now = { ...shot }
    this.start()
  }

  private hide(covered: boolean) {
    if (this.covered === covered) return
    this.covered = covered
    if (!covered) this.start()
  }

  private fitTo(frame: HTMLElement) {
    this.resizeObserver.unobserve(this.options.frame)
    this.options.frame = frame
    this.resizeObserver.observe(frame)
    this.orbit = { azimuth: 0, elevation: 0 }
    this.shaded = ''
    this.resize()
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.frame)
    this.resizeObserver.disconnect()
    this.viewObserver.disconnect()
    const { canvas } = this.options
    canvas.removeEventListener('pointerdown', this.onPointerDown)
    canvas.removeEventListener('pointermove', this.onPointerMove)
    canvas.removeEventListener('pointerup', this.onPointerUp)
    canvas.removeEventListener('pointercancel', this.onPointerUp)
    canvas.removeEventListener('keydown', this.onKeyDown)
    this.scene.traverse((node) => {
      const mesh = node as THREE.Mesh
      if (mesh.isMesh) mesh.geometry.dispose()
    })
    this.sheet.texture.dispose()
    this.plaster.dispose()
    this.site.dispose()
    this.backdrop.dispose()
    this.renderer.dispose()
  }

  // ── Building ────────────────────────────────────────────────────────────

  private buildLights() {
    const { sun } = this
    sun.target.position.set(6, 0, 4.5)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    sun.shadow.camera.left = -24
    sun.shadow.camera.right = 24
    sun.shadow.camera.top = 24
    sun.shadow.camera.bottom = -24
    sun.shadow.camera.near = 1
    sun.shadow.camera.far = 80
    sun.shadow.bias = -0.0004
    sun.shadow.normalBias = 0.03
    sun.shadow.radius = 6
    sun.shadow.intensity = 0.4
    this.scene.add(sun, sun.target, this.sky)
    for (const [x, y, z] of LAMPS) {
      const lamp = new THREE.PointLight('#FFC27D', 0, 6.5, 1.7)
      lamp.position.set(x, y, z)
      this.lamps.push(lamp)
      this.scene.add(lamp)
    }
  }

  private buildShell() {
    const { w, d, wallHeight } = HOUSE
    const white = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.8 })
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), this.shadeMaterial)
    ground.rotation.x = -Math.PI / 2
    ground.position.set(w / 2, -0.16, d / 2)
    ground.receiveShadow = true
    this.scene.add(ground)

    const deckWidth = BALCONY.x1 - BALCONY.x0
    const deckDepth = BALCONY.z1 - d
    const deckX = (BALCONY.x0 + BALCONY.x1) / 2
    const block = (width: number, depth: number, x: number, z: number, top: boolean) => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(width, top ? 0.04 : 0.12, depth),
        top ? this.floorMaterial : this.slabMaterial,
      )
      mesh.position.set(x, top ? -0.02 : -0.1, z)
      mesh.castShadow = !top
      mesh.receiveShadow = true
      this.base.add(mesh)
    }
    block(w + 0.4, d + 0.4, w / 2, d / 2, false)
    block(deckWidth + 0.2, deckDepth + 0.1, deckX, d + deckDepth / 2 + 0.05, false)
    block(w, d, w / 2, d / 2, true)
    block(deckWidth, deckDepth, deckX, d + deckDepth / 2, true)

    const materials = {
      wall: this.wallMaterial,
      cap: this.capMaterial,
      white,
      glass: this.glassMaterial,
    }
    for (const wall of WALLS) this.walls.push(buildWall(wall, wallHeight, materials))
    this.raised.add(...this.walls)
    // Wall lamps. The table and floor lamps come in with the furniture.
    for (const [x, y, z] of LAMPS.slice(3)) {
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), this.lampMaterial)
      globe.position.set(x, y, z)
      this.furniture.add(globe)
    }
  }

  /** The upper floor, its terrace and the roof: one lid that lifts off the ground floor. */
  private buildUpper() {
    const { y, d, wallHeight, ridge, eave } = UPPER
    const fading = <T extends THREE.Material>(material: T, full = 1) => {
      material.transparent = true
      this.lid.push({ material, full })
      return material
    }
    const white = fading(new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.8 }))
    const deck = fading(new THREE.MeshStandardMaterial({ color: OAK, roughness: 0.85 }))
    const glass = this.upperGlass.material
    this.lid.push(this.upperGlass)
    // The terrace rail stays clear glass when the windows darken.
    const rail = fading(this.glassMaterial.clone(), 0.3)
    fading(this.roofMaterial)

    const box = (
      material: THREE.Material,
      x0: number,
      x1: number,
      y0: number,
      y1: number,
      z0: number,
      z1: number,
    ) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), material)
      mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
      mesh.castShadow = material !== rail
      mesh.receiveShadow = true
      this.upper.add(mesh)
    }
    // The slab, in three pieces round the stairwell.
    const under = y - 0.2
    box(white, -0.2, HOUSE.w + 0.2, under, y, -0.2, STAIR.z0 - 0.04)
    box(white, STAIR.x1 + 0.05, HOUSE.w + 0.2, under, y, STAIR.z0 - 0.04, STAIR.z1 + 0.04)
    box(white, -0.2, HOUSE.w + 0.2, under, y, STAIR.z1 + 0.04, HOUSE.d + 0.2)
    box(deck, 0.1, HOUSE.w - 0.1, y, y + 0.02, d + 0.1, HOUSE.d - 0.1)

    const materials = { wall: this.upperWallMaterial, white, glass }
    for (const wall of UPPER_WALLS) {
      const group = buildWall(wall, wallHeight, materials)
      group.position.y = y
      this.upper.add(group)
    }
    for (const [[ax, az], [bx, bz]] of TERRACE_RAIL) {
      const x0 = Math.min(ax, bx)
      const x1 = Math.max(ax, bx)
      const z0 = Math.min(az, bz)
      const z1 = Math.max(az, bz)
      box(rail, x0 - 0.015, x1 + 0.015, y, y + 1.02, z0 - 0.015, z1 + 0.015)
      box(white, x0 - 0.03, x1 + 0.03, y + 1.02, y + 1.06, z0 - 0.03, z1 + 0.03)
    }

    const eaves = y + wallHeight
    const gable = new THREE.Shape()
    gable.moveTo(0, 0)
    gable.lineTo(d, 0)
    gable.lineTo(d / 2, ridge)
    const gableGeometry = new THREE.ExtrudeGeometry(gable, { depth: 0.2, bevelEnabled: false })
    for (const x of [0, HOUSE.w]) {
      const end = new THREE.Mesh(gableGeometry, this.upperWallMaterial)
      end.rotation.y = -Math.PI / 2
      end.position.set(x + 0.1, eaves, 0)
      end.castShadow = true
      this.upper.add(end)
    }

    const half = d / 2 + eave
    const drop = (eave * ridge) / (d / 2)
    const thick = 0.14
    const chevron = new THREE.Shape()
    chevron.moveTo(-half, -drop)
    chevron.lineTo(0, ridge)
    chevron.lineTo(half, -drop)
    chevron.lineTo(half, -drop - thick)
    chevron.lineTo(0, ridge - thick)
    chevron.lineTo(-half, -drop - thick)
    const overhang = 0.35
    const roof = new THREE.Mesh(
      new THREE.ExtrudeGeometry(chevron, { depth: HOUSE.w + overhang * 2, bevelEnabled: false }),
      this.roofMaterial,
    )
    roof.rotation.y = Math.PI / 2
    roof.position.set(-overhang, eaves + thick + 0.02, d / 2)
    roof.castShadow = true
    roof.receiveShadow = true
    this.upper.add(roof)

    for (const [x, height, z] of UPPER_LAMPS) {
      const lamp = new THREE.PointLight('#FFC27D', 0, 6.5, 1.7)
      lamp.position.set(x, y + height, z)
      this.upperLamps.push(lamp)
    }
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), this.lampMaterial)
    const [gx, gy, gz] = UPPER_LAMPS[2]!
    globe.position.set(gx, y + gy, gz)
    this.upper.add(globe)
    this.upper.visible = false
  }

  private buildPlanSheet() {
    const { x0, z0, x1, z1 } = PLAN_BOUNDS
    const canvas = document.createElement('canvas')
    canvas.width = (x1 - x0) * PLAN_PX_PER_M
    canvas.height = (z1 - z0) * PLAN_PX_PER_M
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 8
    const material = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
      fog: false,
    })
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), material)
    mesh.rotation.x = -Math.PI / 2
    mesh.position.set((x0 + x1) / 2, 0.02, (z0 + z1) / 2)
    mesh.renderOrder = 10
    this.scene.add(mesh)
    this.sheet = { canvas, texture, material }
    this.drawPlan()
    document.fonts?.load('600 16px "Instrument Sans"').then(() => {
      if (!this.disposed) this.drawPlan()
    })
  }

  /** What the drawing adds to the flat walls: openings, furniture, door swings, names, dimensions. */
  private drawPlan() {
    const { canvas, texture } = this.sheet
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const s = PLAN_PX_PER_M
    const { x0, z0 } = PLAN_BOUNDS
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.setTransform(s, 0, 0, s, -x0 * s, -z0 * s)
    ctx.lineJoin = 'round'

    for (const wall of WALLS) {
      const dx = wall.b[0] - wall.a[0]
      const dz = wall.b[1] - wall.a[1]
      ctx.save()
      ctx.translate(wall.a[0], wall.a[1])
      ctx.rotate(Math.atan2(dz, dx))
      for (const opening of wall.open ?? []) {
        const half = wall.t / 2
        ctx.fillStyle = INK.paper
        ctx.fillRect(opening.at, -half - 0.02, opening.w, wall.t + 0.04)
        if (opening.kind === 'door') continue
        ctx.strokeStyle = INK.wall
        ctx.lineWidth = LINE
        ctx.strokeRect(opening.at, -half + 0.01, opening.w, wall.t - 0.02)
        ctx.beginPath()
        ctx.moveTo(opening.at, 0)
        ctx.lineTo(opening.at + opening.w, 0)
        ctx.stroke()
      }
      ctx.restore()
    }

    ctx.lineWidth = LINE
    ctx.strokeStyle = INK.furniture
    for (const { item, w, d } of this.footprints) {
      ctx.save()
      ctx.translate(item.at[0], item.at[1])
      ctx.rotate((item.rot ?? 0) * DEG)
      ctx.beginPath()
      if (item.tone === 'plant' || item.model === 'floor-lamp') {
        const r = Math.min(w, d, 0.6) / 2
        ctx.arc(0, 0, r, 0, Math.PI * 2)
        if (item.tone === 'plant') {
          for (const turn of [0, 45, 90, 135]) {
            const cos = Math.cos(turn * DEG) * r
            const sin = Math.sin(turn * DEG) * r
            ctx.moveTo(-cos, -sin)
            ctx.lineTo(cos, sin)
          }
        }
      } else {
        ctx.rect(-w / 2, -d / 2, w, d)
      }
      ctx.stroke()
      ctx.restore()
    }

    // The stair: treads, and an arrow up.
    const treads = 12
    const going = (STAIR.x1 - STAIR.x0) / treads
    const middle = (STAIR.z0 + STAIR.z1) / 2
    ctx.beginPath()
    ctx.rect(STAIR.x0, STAIR.z0, STAIR.x1 - STAIR.x0, STAIR.z1 - STAIR.z0)
    for (let i = 1; i < treads; i++) {
      ctx.moveTo(STAIR.x0 + going * i, STAIR.z0)
      ctx.lineTo(STAIR.x0 + going * i, STAIR.z1)
    }
    ctx.moveTo(STAIR.x1 - going / 2, middle)
    ctx.lineTo(STAIR.x0 + going, middle)
    ctx.moveTo(STAIR.x0 + going * 1.8, middle - 0.18)
    ctx.lineTo(STAIR.x0 + going, middle)
    ctx.lineTo(STAIR.x0 + going * 1.8, middle + 0.18)
    ctx.stroke()

    for (const swing of doorSwings()) {
      ctx.beginPath()
      ctx.moveTo(swing.x, swing.z)
      ctx.arc(swing.x, swing.z, swing.r, swing.from, swing.from + swing.sweep, swing.sweep < 0)
      ctx.closePath()
      ctx.fillStyle = INK.swing
      ctx.fill()
      ctx.strokeStyle = INK.door
      ctx.lineWidth = LINE + 0.005
      ctx.stroke()
    }

    const text = (
      label: string,
      x: number,
      z: number,
      size: number,
      weight: number,
      color: string,
      turn = 0,
    ) => {
      ctx.save()
      ctx.translate(x, z)
      ctx.rotate(turn)
      ctx.font = `${weight} ${size}px "Instrument Sans", system-ui, sans-serif`
      ctx.fillStyle = color
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(label, 0, 0)
      ctx.restore()
    }
    for (const room of ROOMS) {
      text(room.name, room.at[0], room.at[1], 0.2, 600, INK.text)
      text(room.area, room.at[0], room.at[1] + 0.27, 0.17, 400, INK.text)
    }

    ctx.strokeStyle = INK.door
    ctx.lineWidth = LINE
    const tick = 0.09
    const off = 0.6
    for (const [from, to, label] of DIMS_TOP) {
      ctx.beginPath()
      ctx.moveTo(from, -off)
      ctx.lineTo(to, -off)
      for (const x of [from, to]) {
        ctx.moveTo(x - tick, -off + tick)
        ctx.lineTo(x + tick, -off - tick)
      }
      ctx.stroke()
      text(label, (from + to) / 2, -off - 0.25, 0.19, 500, INK.door)
    }
    for (const [from, to, label] of DIMS_LEFT) {
      ctx.beginPath()
      ctx.moveTo(-off, from)
      ctx.lineTo(-off, to)
      for (const z of [from, to]) {
        ctx.moveTo(-off - tick, z + tick)
        ctx.lineTo(-off + tick, z - tick)
      }
      ctx.stroke()
      text(label, -off - 0.25, (from + to) / 2, 0.19, 500, INK.door, -Math.PI / 2)
    }
    texture.needsUpdate = true
    this.start()
  }

  private async loadFurniture() {
    const solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })
    const upstairs = solid.clone()
    upstairs.transparent = true
    this.lid.push({ material: upstairs, full: 1 })
    const [ground, upper, stair] = await Promise.all([
      furnish(
        ITEMS.filter((item) => !item.flatOnly),
        { solid, lamp: this.lampMaterial },
        { real: REAL },
      ),
      furnish(UPPER_ITEMS, { solid: upstairs, lamp: this.lampMaterial }, { real: REAL }),
      loadModel('stairs').catch(() => null),
    ])
    if (this.disposed) return
    this.furniture.add(...ground.pieces)
    this.footprints = ground.footprints
    for (const piece of upper.pieces) {
      piece.position.y += UPPER.y
      this.upper.add(piece)
    }
    // A scanned piece wears its own materials, which lift away with the upper floor too.
    for (const { holder } of upper.stood.values()) {
      holder.traverse((node) => {
        const material = (node as THREE.Mesh).material as THREE.Material | undefined
        if (!material) return
        material.transparent = true
        this.lid.push({ material, full: 1 })
      })
    }
    if (stair) {
      // The model climbs 4 m along its own z; here it climbs one storey from east to west.
      const flight = new THREE.Mesh(
        tinted(stair, () => OAK),
        solid,
      )
      const run = (STAIR.x1 - STAIR.x0) / 5.08
      flight.scale.set((STAIR.z1 - STAIR.z0) / 1.62, UPPER.y / 4, run)
      flight.rotation.y = Math.PI / 2
      flight.position.set(STAIR.x1 + 0.44 * run, 0, (STAIR.z0 + STAIR.z1) / 2)
      flight.castShadow = true
      flight.receiveShadow = true
      this.furniture.add(flight)
    }
    this.drawPlan()
    await Promise.all([this.site.load(), this.backdrop.ready])
    await this.site.buildCar()
    if (this.disposed) return
    // Materials are built off the main thread, with the lamps out and then with them on, and
    // everything is drawn once, so nothing is left to build or upload in the middle of a scroll.
    await this.build(0)
    if (this.disposed) return
    this.readyAt = performance.now()
    this.renderFrame(performance.now(), 0)
    this.options.onReady()
    this.start()
    for (const shot of WARM) {
      await this.build(shot.light ?? 0)
      await new Promise((done) => setTimeout(done, 60))
      if (this.disposed) return
      this.rehearse(shot)
    }
    this.options.onWarm()
  }

  private async build(light: number) {
    this.light(light > 0)
    await this.renderer.compileAsync(this.scene, this.camera)
  }

  /** Lamps that are out cost as much to draw as lamps that are lit, so they leave the scene. */
  private light(on: boolean) {
    for (const lamp of [...this.lamps, ...this.upperLamps, ...this.site.lights]) lamp.visible = on
  }

  /** Draws a moment and puts the present one back over it before the browser shows either. */
  private rehearse(shot: Partial<Shot>) {
    const { now, goal } = this
    this.now = { ...now, ...shot }
    this.goal = this.now
    this.renderFrame(performance.now(), 0)
    this.now = now
    this.goal = goal
    this.shaded = ''
    this.renderFrame(performance.now(), 0)
  }

  // ── Camera ──────────────────────────────────────────────────────────────

  private rectOf(element: HTMLElement): Rect {
    const box = element.getBoundingClientRect()
    const origin = this.options.canvas.getBoundingClientRect()
    return { x: box.left - origin.left, y: box.top - origin.top, w: box.width, h: box.height }
  }

  /** How far the camera drifts when the raised model is left alone, in degrees. The house stands still. */
  private drift() {
    if (this.reduced.matches || !this.readyAt) return 0
    const { raise, lift, inside, site } = this.now
    const { smoothstep } = THREE.MathUtils
    const outside = smoothstep(raise * (1 - lift), 0.5, 1) * (1 - smoothstep(inside, 0, 0.5))
    return 3 * outside * (1 - site)
  }

  /**
   * Looking in from outside. Four views are blended: straight down on the plan, the
   * model from its corner, the finished house from low in its plot, and the last look.
   */
  private outsidePose(view: Rect, frame: Rect) {
    const { raise, lift, turn, site } = this.now
    const { lerp } = THREE.MathUtils
    const sway = Math.sin(this.swayed / 3200) * this.drift()
    const mix = (plan: number, model: number, plot: number, last: number) =>
      lerp(lerp(lerp(plan, model, raise), plot, site), last, lift)

    const swing = this.orbit.azimuth + sway + turn
    const azimuth =
      mix(
        0,
        MODEL_VIEW.azimuth + swing,
        SITE_VIEW.azimuth + swing,
        AERIAL_VIEW.azimuth + this.orbit.azimuth,
      ) * DEG
    const elevation =
      Math.max(
        mix(
          89.2,
          MODEL_VIEW.elevation + this.orbit.elevation,
          SITE_VIEW.elevation + this.orbit.elevation * 0.4,
          AERIAL_VIEW.elevation + this.orbit.elevation * 0.4,
        ),
        1.2,
      ) * DEG
    const fov = lerp(lerp(ORBIT_FOV, SITE_VIEW.fov, site), AERIAL_VIEW.fov, lift)
    const back = new THREE.Vector3(
      Math.sin(azimuth) * Math.cos(elevation),
      Math.sin(elevation),
      Math.cos(azimuth) * Math.cos(elevation),
    )
    const right = new THREE.Vector3(Math.cos(azimuth), 0, -Math.sin(azimuth))
    const up = back.clone().cross(right)

    const fit = (size: readonly [number, number]) => Math.min(frame.w / size[0], frame.h / size[1])
    const pxPerMetre = mix(
      fit(PLAN_VIEW.fit),
      fit(MODEL_VIEW.fit),
      fit(SITE_VIEW.fit),
      fit(AERIAL_VIEW.fit),
    )
    const modelAnchor = MODEL_VIEW.pivot
      .clone()
      .addScaledVector(right, MODEL_VIEW.shift[0])
      .addScaledVector(up, -MODEL_VIEW.shift[1])
    const anchor = PLAN_VIEW.anchor
      .clone()
      .lerp(modelAnchor, raise)
      .lerp(SITE_VIEW.anchor, site)
      .lerp(AERIAL_VIEW.anchor, lift)

    const target = anchor
      .addScaledVector(right, (view.x + view.w / 2 - (frame.x + frame.w / 2)) / pxPerMetre)
      .addScaledVector(up, -(view.y + view.h / 2 - (frame.y + frame.h / 2)) / pxPerMetre)
    const distance = view.h / pxPerMetre / 2 / Math.tan((fov * DEG) / 2)
    return { position: target.clone().addScaledVector(back, distance), target, fov }
  }

  private insidePose() {
    // The walk is a loop, so a shot may run on past its end.
    const along = this.now.walk % 1
    const position = this.path.getPointAt(along)
    const ahead = this.path.getTangentAt(along)
    const heading = Math.atan2(ahead.x, ahead.z) + this.yaw
    const target = new THREE.Vector3(
      position.x + Math.sin(heading) * 4,
      1.35,
      position.z + Math.cos(heading) * 4,
    )
    return { position, target }
  }

  private resize() {
    const { canvas } = this.options
    if (!canvas.clientWidth || !canvas.clientHeight) return
    this.renderer.setSize(canvas.clientWidth, canvas.clientHeight, false)
    this.start()
  }

  private start() {
    if (this.disposed || this.frame || this.covered) return
    this.last = performance.now()
    this.frame = requestAnimationFrame(this.tick)
  }

  private tick = (now: number) => {
    this.frame = 0
    if (this.disposed) return
    // A frame can be stamped a touch before the call that asked for it.
    const dt = THREE.MathUtils.clamp((now - this.last) / 1000, 0, 0.05)
    this.last = now
    const moving = this.renderFrame(now, dt)
    if (this.visible && !this.covered && moving) this.start()
  }

  /** Draws one frame and says whether another is needed. */
  private renderFrame(now: number, dt: number) {
    const { canvas } = this.options
    const still = this.reduced.matches
    let settled = true
    // The sway holds where it is while the page scrolls, so it never pulls against the film.
    this.calm += ((now - this.movedAt > 500 ? 1 : 0) - this.calm) * (1 - Math.exp(-dt * 5))
    this.swayed += dt * 1000 * this.calm
    for (const key of SHOT_KEYS) {
      const gap = this.goal[key] - this.now[key]
      if (still || key !== 'walk' || Math.abs(gap) < 5e-4) {
        this.now[key] = this.goal[key]
      } else {
        // The walk trails the scrollbar a little, so the steps feel taken.
        this.now[key] += gap * (1 - Math.exp(-dt * 7))
        settled = false
      }
    }

    const view = { x: 0, y: 0, w: canvas.clientWidth, h: canvas.clientHeight }
    const k = THREE.MathUtils.smootherstep(this.now.inside, 0, 1)
    const outside = this.outsidePose(view, this.rectOf(this.options.frame))
    const inside = this.insidePose()
    this.camera.position.lerpVectors(outside.position, inside.position, k)
    this.camera.lookAt(outside.target.lerp(inside.target, k))
    this.camera.fov = THREE.MathUtils.lerp(outside.fov, WALK_FOV, k)
    this.camera.aspect = view.w / view.h
    // From outside nothing is close, and a nearer plane would have thin things flicker.
    this.camera.near = k > 0 ? 0.05 : 2
    const shift = this.now.aside * k
    if (shift > 0.001) {
      const tall = view.w < view.h
      const x = tall ? 0 : -0.17 * shift * view.w
      const y = tall ? -0.17 * shift * view.h : 0
      this.camera.setViewOffset(view.w, view.h, x, y, view.w, view.h)
    } else this.camera.clearViewOffset()
    this.camera.updateProjectionMatrix()

    const hour = Math.min(Math.floor(this.now.light), 1)
    const from = LIGHTS[hour]!
    const to = LIGHTS[hour + 1]!
    const l = this.now.light - hour
    const tint = (a: string, b: string) => new THREE.Color(a).lerp(new THREE.Color(b), l)
    const level = (a: number, b: number) => a + (b - a) * l
    this.sun.color.copy(tint(from.sun, to.sun))
    // The film curve of the finished scene wants the sun a camera would see, not a studio's.
    this.sun.intensity = level(from.sunPower, to.sunPower) * (1 + 1.5 * this.now.site)
    const stand = (axis: 0 | 1 | 2) =>
      THREE.MathUtils.lerp(
        level(from.sunAt[axis], to.sunAt[axis]),
        level(SITE_SUN[hour]![axis], SITE_SUN[hour + 1]![axis]),
        this.now.site,
      )
    this.sun.position.set(6 + stand(0), stand(1), 4.5 + stand(2))
    // The model's shade is a soft wash on its sheet. The house's is the dark a real sun leaves.
    this.sun.shadow.intensity = THREE.MathUtils.lerp(0.4, 0.9, this.now.site)
    this.sun.shadow.radius = THREE.MathUtils.lerp(6, 3, this.now.site)
    this.sky.color.copy(tint(from.sky, to.sky))
    this.sky.groundColor.copy(tint(from.earth, to.earth))
    // Round the finished house the photographed sky does most of this light's work.
    this.sky.intensity = level(from.skyPower, to.skyPower) * (1 - 0.72 * this.now.site)
    // Standing in the finished house, daylight comes back off its floors and walls.
    const room = k * this.now.site
    this.sky.intensity += 0.9 * room
    this.sky.color.lerp(ROOM, room)
    this.sky.groundColor.lerp(ROOM, room)
    const glow = level(from.lamp, to.lamp)
    this.lampMaterial.emissiveIntensity = glow * 1.6
    for (const lamp of this.lamps) lamp.intensity = glow * 9
    this.light(glow > 0)

    const r = this.now.raise
    const s = this.now.site
    const lidOn = this.now.top
    // The wiring and pipes are read through the house, so it thins round them.
    const bare = THREE.MathUtils.smoothstep(this.now.wire, 0, 0.12)
    const lidFade = THREE.MathUtils.smoothstep(lidOn, 0, 0.6)
    const paper = tint(from.behind, to.behind)
    const flatWall = new THREE.Color(INK.wall)
    this.renderer.setClearColor(paper, 1)
    this.shadeMaterial.color.copy(tint(from.shade, to.shade))
    this.shadeMaterial.opacity = level(from.shadePower, to.shadePower) * (1 - s)
    this.raised.scale.y = Math.max(r, 0.003)
    // The walls go down first, each from its first corner to its second like a pen. The rest of the drawing follows.
    const pen = (this.now.drawn / 0.8) * this.walls.length
    this.walls.forEach((wall, index) => {
      const length = THREE.MathUtils.clamp(pen - index, 0, 1)
      wall.visible = length > 0
      wall.scale.x = Math.max(length, 1e-4)
    })
    this.furniture.visible = r > 0.01
    this.base.visible = r > 0.002
    const wallTint = tint(from.wall, to.wall)
    const see = level(from.wallOpacity, to.wallOpacity) * (1 - 0.45 * bare)
    this.wallMaterial.color.copy(flatWall).lerp(wallTint, r).lerp(new THREE.Color(RENDER), s)
    this.wallMaterial.emissive.copy(wallTint)
    this.wallMaterial.opacity = THREE.MathUtils.lerp(THREE.MathUtils.lerp(1, see, r), 1, s)
    this.wallMaterial.emissiveIntensity = 0.12 * r * (1 - s)
    this.wallMaterial.depthWrite = s > 0.5
    this.wallMaterial.roughness = THREE.MathUtils.lerp(0.35, 0.92, s)
    this.capMaterial.color.copy(flatWall).lerp(tint(from.cap, to.cap), r)
    // By day a window is dark and mirrors the sky. As the lamps come on the room shows through.
    // From inside the room it is clear at any hour.
    const out = s * (1 - k)
    const pane = 0.3 + out * (0.58 - 0.34 * glow) - 0.22 * s * k
    for (const glass of [this.glassMaterial, this.upperGlass.material]) {
      glass.color.set('#FFFFFF').lerp(new THREE.Color(PANE), out)
      glass.metalness = 0.6 * out
      glass.emissiveIntensity = glow * 0.55 * s
    }
    this.glassMaterial.opacity = pane
    this.upperGlass.full = pane

    // The lid drops on from above, and fades as it lifts away.
    this.upper.visible = lidOn > 0.01 && r > 0.5
    this.upper.position.y = (1 - lidOn) ** 2 * 7
    for (const { material, full } of this.lid) {
      material.opacity = full * lidFade * (1 - 0.86 * bare)
    }
    this.upperWallMaterial.color.copy(wallTint).lerp(new THREE.Color(TIMBER), s)
    this.upperWallMaterial.emissive.copy(wallTint)
    this.upperWallMaterial.emissiveIntensity = 0.12 * (1 - s)
    this.upperWallMaterial.opacity = THREE.MathUtils.lerp(see, 1, s) * lidFade
    this.upperWallMaterial.depthWrite = s > 0.5
    this.upperWallMaterial.roughness = THREE.MathUtils.lerp(0.35, 0.8, s)
    this.roofMaterial.color.copy(tint(from.cap, to.cap)).lerp(new THREE.Color(SLATE), s)
    for (const lamp of this.upperLamps) lamp.intensity = glow * 9 * lidOn

    this.backdrop.haze(this.now.light, this.fog.color)
    this.fog.density = 0.004 * s
    this.backdrop.update(
      {
        hour: this.now.light,
        towards: this.sun.position.clone().sub(this.sun.target.position).normalize(),
        fade: s,
      },
      this.camera,
    )
    this.backdrop.light(this.scene, this.now.light, s)
    this.grade(s)
    this.dressed.value = s
    this.site.update({
      fade: s,
      drive: this.now.drive,
      glow,
      time: still ? 0 : now / 1000,
      leaf: tint(from.leaf, to.leaf),
    })
    this.floorMaterial.color
      .copy(paper)
      .lerp(tint(from.floor, to.floor), r)
      .lerp(new THREE.Color(BOARDS), s)
    this.floorMaterial.roughness = THREE.MathUtils.lerp(0.95, 0.62, s)
    this.services.show(this.now.wire)
    this.slabMaterial.color.copy(paper).lerp(new THREE.Color('#FFFFFF'), r)
    const drawn =
      (1 - THREE.MathUtils.smoothstep(r, 0.02, 0.45)) *
      THREE.MathUtils.smoothstep(this.now.drawn, 0.8, 1)
    this.sheet.material.opacity = drawn
    this.sheet.material.visible = drawn > 0.01

    // The leaves' sway is far too small to see in their shadows, so it does not redraw them.
    const { raise, top, light, site, drive, drawn: pencil } = this.now
    const shaded = [raise, top, light, site, drive, pencil].map((part) => part.toFixed(4)).join()
    this.renderer.shadowMap.needsUpdate = shaded !== this.shaded
    this.shaded = shaded
    this.renderer.render(this.scene, this.camera)
    // The plot is alive: the leaves move.
    return !settled || this.drift() > 0 || (s > 0.01 && !still)
  }

  // ── Input ───────────────────────────────────────────────────────────────

  private onPointerDown = (event: PointerEvent) => {
    // The flat plan has no other side to turn to.
    if (this.now.raise < 0.5) return
    this.drag = { x: event.clientX, y: event.clientY, id: event.pointerId }
    this.options.canvas.setPointerCapture(event.pointerId)
  }

  private onPointerMove = (event: PointerEvent) => {
    if (!this.drag || event.pointerId !== this.drag.id) return
    const dx = event.clientX - this.drag.x
    const dy = event.clientY - this.drag.y
    this.drag.x = event.clientX
    this.drag.y = event.clientY
    if (this.now.inside > 0.5) {
      this.yaw = THREE.MathUtils.clamp(this.yaw + dx * 0.006, -1.9, 1.9)
    } else {
      this.orbit.azimuth = THREE.MathUtils.clamp(this.orbit.azimuth - dx * 0.3, -80, 80)
      this.orbit.elevation = THREE.MathUtils.clamp(this.orbit.elevation + dy * 0.2, -12, 28)
    }
    this.start()
  }

  private onPointerUp = (event: PointerEvent) => {
    if (this.drag?.id === event.pointerId) this.drag = null
  }

  /** Left and right do what a drag does, so the model never needs a pointer. */
  private onKeyDown = (event: KeyboardEvent) => {
    const turn = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (!turn || this.now.raise < 0.5) return
    if (this.now.inside > 0.5) {
      this.yaw = THREE.MathUtils.clamp(this.yaw - turn * 0.2, -1.9, 1.9)
    } else {
      this.orbit.azimuth = THREE.MathUtils.clamp(this.orbit.azimuth + turn * 8, -80, 80)
    }
    event.preventDefault()
    this.start()
  }
}
