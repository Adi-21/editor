import * as THREE from 'three'
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { buildWall, furnish, real, type Tones } from '../house/build'
import { HOUSE, type Real } from '../house/layout'
import { loadTexture } from '../house/models'
import { FLOORS } from './floors'
import {
  HOMES,
  LIFTS,
  mirrored,
  onFloor,
  PASSAGES,
  PLATE,
  type Place,
  PODIUM,
  type Slab,
  STAIRS,
  STEP,
} from './plate'
import { UNITS, type Unit } from './units'

const IRIS = '#6449C4'
const NIGHT = '#211A3D'
const LAMP = '#FFC27D'
const WALNUT = '#8A6244'
const LINEN = '#EEE9DF'
/** Furniture in a home that is walked through wears cloth, timber and stone, not the brand. */
const TONES: Tones = {
  white: () => '#F4F1EA',
  lilac: () => '#A9A69E',
  oak: () => WALNUT,
  bed: ({ y }) => (y < 0.3 ? WALNUT : LINEN),
  plant: ({ y, height }) => (y < Math.min(0.3, height * 0.24) ? '#B9785A' : '#46724B'),
  island: ({ y, height }) => (y > height - 0.06 ? '#4A4743' : '#F4F1EA'),
  steel: () => '#B5B7BC',
  dark: () => '#3A3836',
  shade: ({ y, height }) => (y > height * 0.72 ? '#E6DAC3' : '#F4F1EA'),
}
/** The scanned piece that stands where each drawn kind is placed in a flat. */
const REAL: Record<string, Real> = {
  sofa: { model: 'sofa-fabric', wide: 1.85, lift: 7 },
  'tv-stand': { model: 'cabinet', wide: 1.5 },
  'dining-table': { model: 'wood-table', wide: 1.13 },
  'dining-chair': { model: 'leather-chair', wide: 0.43 },
  'office-table': { model: 'wood-table', wide: 1 },
  'office-chair': { model: 'armchair', wide: 0.66 },
  'bedside-table': { model: 'side-table', wide: 0.42 },
  'indoor-plant': { model: 'potted-plant', wide: 0.6 },
  'small-indoor-plant': { model: 'potted-plant', wide: 0.45 },
}
const PICTURE: Real = { model: 'picture', wide: 0.14, turn: -90 }
const SUCCULENT: Real = { model: 'succulent', wide: 0.17 }
const PENDANT: Real = { model: 'pendant', wide: 0.34 }

/** A window that lets daylight into a home: its middle, its size, and the way in. */
type Pane = { x: number; y: number; z: number; w: number; h: number; nx: number; nz: number }
const SLAB = 0.32
const TOP = PODIUM + FLOORS * STEP
/** Dots of the label drawing to a metre of floor. */
const INK = 48
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0)
const FLIP = new THREE.Matrix4().makeScale(-1, 1, 1)
const KINDS = Object.values(UNITS) as Unit[]

/** One instanced part of the tower, with the floor each instance belongs to. */
type Stack = { mesh: THREE.InstancedMesh; base: THREE.Matrix4[]; level: number[]; shell: boolean }

/** Where a unit box must go to fill this space. */
function span(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) {
  return new THREE.Matrix4().compose(
    new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2),
    new THREE.Quaternion(),
    new THREE.Vector3(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)),
  )
}

const standing = (at: Place) =>
  new THREE.Matrix4().set(at.a, 0, at.c, at.e, 0, 1, 0, 0, at.b, 0, at.d, at.f, 0, 0, 0, 1)

/** A unit box filling a rectangle of the floor between two heights. */
const filling = ({ rect: [x0, z0, x1, z1], at }: Slab, y0: number, y1: number, grown = 0) =>
  standing(at).multiply(span(x0 - grown, x1 + grown, y0, y1, z0 - grown, z1 + grown))

const lifted = (y: number) => new THREE.Matrix4().makeTranslation(0, y, 0)

/** Every mesh under `root` that wears `material`, as one geometry. */
function fused(root: THREE.Object3D, material: THREE.Material) {
  root.updateMatrixWorld(true)
  const parts: THREE.BufferGeometry[] = []
  root.traverse((node) => {
    if (node instanceof THREE.Mesh && node.material === material) {
      parts.push(node.geometry.clone().applyMatrix4(node.matrixWorld))
    }
  })
  if (!parts.length) return null
  const whole = mergeGeometries(parts)
  for (const part of parts) part.dispose()
  return whole
}

/** Lays a photographed surface over a home's own plan, so boards run square to its walls. */
function laid(geometry: THREE.BufferGeometry, metres: number) {
  const position = geometry.attributes.position!
  const normal = geometry.attributes.normal!
  const uv = new Float32Array(position.count * 2)
  for (let i = 0; i < position.count; i++) {
    const flat = Math.abs(normal.getY(i)) > 0.5
    const along = flat || Math.abs(normal.getZ(i)) > 0.5 ? position.getX(i) : position.getZ(i)
    uv[i * 2] = (flat ? position.getZ(i) : position.getY(i)) / metres
    uv[i * 2 + 1] = along / metres
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  return geometry
}

/** The windows and glass doors of a home's outside walls, widest first. */
function panesOf(unit: Unit) {
  const indoors = (x: number, z: number) =>
    unit.spaces.some(
      ({ rect: [x0, z0, x1, z1], balcony }) => !balcony && x > x0 && x < x1 && z > z0 && z < z1,
    )
  const panes: Pane[] = []
  for (const wall of unit.walls) {
    if (wall.t < 0.15) continue
    const dx = wall.b[0] - wall.a[0]
    const dz = wall.b[1] - wall.a[1]
    const length = Math.hypot(dx, dz)
    for (const opening of wall.open ?? []) {
      if (opening.kind === 'door') continue
      const along = (opening.at + opening.w / 2) / length
      const x = wall.a[0] + dx * along
      const z = wall.a[1] + dz * along
      const side = [1, -1].find((way) =>
        indoors(x - (dz / length) * 0.4 * way, z + (dx / length) * 0.4 * way),
      )
      if (!side) continue
      const sill = opening.kind === 'slider' ? 0 : (opening.sill ?? 0.9)
      const head = opening.kind === 'slider' ? 2.2 : 2.1
      panes.push({
        x,
        y: (sill + head) / 2,
        z,
        w: opening.w,
        h: head - sill,
        nx: (-dz / length) * side,
        nz: (dx / length) * side,
      })
    }
  }
  return panes.sort((p, q) => q.w * q.h - p.w * p.h)
}

/**
 * The tower as a real building. Every floor is the same plate of thirteen homes in two
 * wings, each with the outer walls and windows of its plan. One floor at a time is built
 * in full, with its inner walls, doors and furniture, for the walk inside it. The floors
 * above it can also fold away so that floor is seen from above with its roof off.
 */
export class Building {
  readonly group = new THREE.Group()
  /** The floor built in full. It sits at the level the cut was last made at. */
  readonly plate = new THREE.Group()
  private stacks: Stack[] = []
  private crown = new THREE.Group()
  private band = new THREE.Group()
  private homes: THREE.Group[] = []
  private ceilings: THREE.Object3D[] = []
  private lights = new THREE.Group()
  private lamps: THREE.PointLight[] = []
  private fill = new THREE.PointLight('#FFF6EA', 2, 16, 1.4)
  private daylight: THREE.RectAreaLight[] = []
  private panes = new Map<Unit, Pane[]>()
  private lids = new Map<Unit, THREE.BufferGeometry>()
  private lid: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
  private names: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  private unit = new THREE.BoxGeometry(1, 1, 1)

  constructor() {
    const white = new THREE.MeshStandardMaterial({ color: '#FBFAFD', roughness: 0.6 })
    const dark = new THREE.MeshStandardMaterial({ color: '#2A2733', roughness: 0.5 })
    // Mirror-like, so every window carries the sky.
    const glazing = new THREE.MeshStandardMaterial({
      color: '#8FA1BA',
      roughness: 0.07,
      metalness: 0.78,
    })
    const top = (geometry: THREE.BufferGeometry, material: THREE.Material, at: THREE.Matrix4) => {
      const mesh = new THREE.Mesh(geometry, material)
      mesh.matrixAutoUpdate = false
      mesh.matrix.copy(at)
      mesh.castShadow = true
      mesh.receiveShadow = true
      this.crown.add(mesh)
    }

    // The mark on a floor is made of parts that overlap, so the stencil lets each pixel
    // take the tint once however many of them cover it.
    const tint = new THREE.MeshBasicMaterial({
      color: IRIS,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
      stencilWrite: true,
      stencilRef: 1,
      stencilFunc: THREE.NotEqualStencilFunc,
      stencilZPass: THREE.ReplaceStencilOp,
    })
    const marked = (geometry: THREE.BufferGeometry, at: THREE.Matrix4) => {
      const mesh = new THREE.Mesh(geometry, tint)
      mesh.matrixAutoUpdate = false
      mesh.matrix.copy(at)
      this.band.add(mesh)
    }

    for (const kind of KINDS) {
      // The outside of one home for one floor: its outer walls, windows and balcony rail.
      const outer = new THREE.Group()
      for (const wall of kind.walls) {
        if (wall.t < 0.15 && !wall.h) continue
        outer.add(buildWall(wall, STEP - SLAB, { wall: white, white, glass: glazing }))
      }
      const deck = new THREE.Group()
      const sheet = new THREE.Group()
      const bulk = new THREE.Group()
      for (const {
        rect: [x0, z0, x1, z1],
      } of kind.spaces) {
        const slab = new THREE.Mesh(this.unit, white)
        slab.applyMatrix4(span(x0 - 0.1, x1 + 0.1, -SLAB, 0, z0 - 0.1, z1 + 0.1))
        deck.add(slab)
        const leaf = new THREE.Mesh(this.unit, white)
        leaf.applyMatrix4(span(x0, x1, 0, 0.01, z0, z1))
        sheet.add(leaf)
        const storey = new THREE.Mesh(this.unit, white)
        storey.applyMatrix4(span(x0 - 0.3, x1 + 0.3, 0, STEP, z0 - 0.3, z1 + 0.3))
        bulk.add(storey)
      }
      const solid = fused(outer, white)!
      const panes = fused(outer, glazing)!
      const floor = fused(deck, white)!
      const volume = fused(bulk, white)!
      this.lids.set(kind, fused(sheet, white)!)
      outer.traverse((node) => {
        if (node instanceof THREE.Mesh) node.geometry.dispose()
      })
      // Homes that keep the plan's handedness, then its mirror images, drawn by a mirrored mesh.
      for (const hand of [false, true]) {
        const homes = HOMES.filter((home) => home.unit === kind && mirrored(home.at) === hand)
        if (!homes.length) continue
        const each = homes.map((home) =>
          hand ? FLIP.clone().multiply(standing(home.at)) : standing(home.at),
        )
        this.stack(solid, white, each, true, hand)
        this.stack(panes, glazing, each, true, hand)
        this.stack(floor, white, each, false, hand)
      }
      // The roof over each home, and an upstand round it.
      for (const home of HOMES) {
        if (home.unit !== kind) continue
        top(floor, white, lifted(TOP).multiply(standing(home.at)))
        marked(volume, standing(home.at))
        top(
          floor,
          white,
          lifted(TOP + 1.1)
            .multiply(standing(home.at))
            .multiply(new THREE.Matrix4().makeScale(1, 1.1 / SLAB, 1)),
        )
      }
    }

    // The corridors read as solid from outside. The lifts and stairs are darker shafts.
    const shafts = [...LIFTS, ...STAIRS]
    this.stack(
      this.unit,
      white,
      [...PASSAGES, ...shafts].map((each) => filling(each, -SLAB, 0, 0.1)),
      false,
    )
    this.stack(
      this.unit,
      white,
      PASSAGES.map((each) => filling(each, 0, STEP - SLAB)),
      true,
    )
    this.stack(
      this.unit,
      dark,
      shafts.map((each) => filling(each, 0, STEP - SLAB)),
      true,
    )
    for (const each of PASSAGES)
      top(this.unit, white, lifted(TOP).multiply(filling(each, -SLAB, 0.6)))
    for (const each of LIFTS) top(this.unit, dark, lifted(TOP).multiply(filling(each, -SLAB, 4.4)))
    for (const each of STAIRS)
      top(this.unit, white, lifted(TOP).multiply(filling(each, -SLAB, 3.2)))
    for (const each of PASSAGES) marked(this.unit, filling(each, 0, STEP, 0.3))
    this.band.visible = false
    this.group.add(this.crown, this.band)

    this.lid = new THREE.Mesh(
      this.lids.get(KINDS[0]!)!,
      new THREE.MeshBasicMaterial({
        color: IRIS,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      }),
    )
    this.lid.matrixAutoUpdate = false
    this.lid.visible = false
    this.names = this.buildNames()
    this.buildPlate()
    this.plate.add(this.lid, this.names)
    this.plate.visible = false
    this.group.add(this.plate)
  }

  /** The same parts on every floor. `shell` parts give way to the floor built in full. */
  private stack(
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    each: THREE.Matrix4[],
    shell: boolean,
    flipped = false,
  ) {
    const mesh = new THREE.InstancedMesh(geometry, material, each.length * FLOORS)
    const base: THREE.Matrix4[] = []
    const level: number[] = []
    for (let floor = 0; floor < FLOORS; floor++) {
      for (const matrix of each) {
        base.push(lifted(PODIUM + floor * STEP).multiply(matrix))
        level.push(floor)
      }
    }
    base.forEach((matrix, index) => {
      mesh.setMatrixAt(index, matrix)
    })
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.frustumCulled = false
    if (flipped) mesh.scale.x = -1
    this.group.add(mesh)
    this.stacks.push({ mesh, base, level, shell })
  }

  /** The floor in full: every home with its rooms, the corridors, the lifts and the stairs. */
  private buildPlate() {
    const wall = new THREE.MeshStandardMaterial({ color: '#F7F2E9', roughness: 0.94 })
    const white = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.8 })
    const trim = new THREE.MeshStandardMaterial({ color: '#FBFAF6', roughness: 0.42 })
    const cap = new THREE.MeshStandardMaterial({ color: IRIS, roughness: 0.7 })
    // Brighter than the photograph, which is of a darker board than a flat's floor.
    const oak = new THREE.MeshStandardMaterial({
      map: loadTexture('oak'),
      color: new THREE.Color(1.3, 1.27, 1.22),
      roughness: 0.46,
    })
    const door = new THREE.MeshStandardMaterial({
      map: loadTexture('oak'),
      color: new THREE.Color(1.7, 1.66, 1.6),
      roughness: 0.5,
    })
    const tile = new THREE.MeshStandardMaterial({
      color: '#E6E3DD',
      normalMap: loadTexture('paving-n'),
      normalScale: new THREE.Vector2(0.6, 0.6),
      roughness: 0.3,
    })
    const glow = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      emissive: '#FFE7C4',
      emissiveIntensity: 2.4,
    })
    const spot = new THREE.CylinderGeometry(0.075, 0.075, 0.012, 20)
    const steel = new THREE.MeshStandardMaterial({
      color: '#8E8AA0',
      roughness: 0.35,
      metalness: 0.6,
    })
    const glass = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      transparent: true,
      opacity: 0.07,
      roughness: 0.05,
      depthWrite: false,
    })
    const box = (parent: THREE.Object3D, material: THREE.Material, matrix: THREE.Matrix4) => {
      const mesh = new THREE.Mesh(this.unit, material)
      mesh.applyMatrix4(matrix)
      mesh.receiveShadow = true
      parent.add(mesh)
      return mesh
    }

    const templates = new Map<Unit, THREE.Group>()
    for (const kind of KINDS) {
      const rough = new THREE.Group()
      const over = new THREE.Group()
      for (const space of kind.spaces) {
        const [x0, z0, x1, z1] = space.rect
        const wet = space.balcony || space.id === 'wc' || space.id === 'bath'
        box(rough, wet ? tile : oak, span(x0, x1, 0, 0.03, z0, z1))
        if (space.balcony) continue
        box(over, white, span(x0, x1, HOUSE.wallHeight - 0.01, HOUSE.wallHeight + 0.1, z0, z1))
      }
      for (const [x, , z] of kind.lamps) {
        const lamp = new THREE.Mesh(spot, glow)
        lamp.position.set(x, HOUSE.wallHeight - 0.014, z)
        over.add(lamp)
      }
      for (const each of kind.walls) {
        rough.add(buildWall(each, HOUSE.wallHeight, { wall, white, glass, cap, trim, door }))
      }
      // One mesh a material, so a whole floor of homes is a handful of draws.
      const template = new THREE.Group()
      for (const material of [wall, white, trim, cap, glass, oak, door, tile]) {
        const geometry = fused(rough, material)
        if (!geometry) continue
        if (material === oak || material === door) laid(geometry, 1.3)
        if (material === tile) laid(geometry, 1.8)
        const mesh = new THREE.Mesh(geometry, material)
        mesh.castShadow = material !== glass && material !== oak && material !== tile
        mesh.receiveShadow = material !== glass
        template.add(mesh)
      }
      const ceiling = new THREE.Group()
      const soffit = new THREE.Mesh(fused(over, white)!, white)
      soffit.castShadow = true
      ceiling.add(soffit, new THREE.Mesh(fused(over, glow)!, glow))
      ceiling.name = 'ceiling'
      ceiling.visible = false
      template.add(ceiling)
      this.panes.set(kind, panesOf(kind))
      rough.traverse((node) => {
        if (node instanceof THREE.Mesh && node.geometry !== this.unit) node.geometry.dispose()
      })
      templates.set(kind, template)
    }
    for (const home of HOMES) {
      const copy = templates.get(home.unit)!.clone()
      copy.matrixAutoUpdate = false
      copy.matrix.copy(standing(home.at))
      this.ceilings.push(copy.getObjectByName('ceiling')!)
      this.homes.push(copy)
      this.plate.add(copy)
    }

    for (const each of PASSAGES) box(this.plate, tile, filling(each, 0, 0.02))
    for (const each of LIFTS) {
      box(this.plate, steel, filling(each, 0, HOUSE.wallHeight)).castShadow = true
    }
    const steps = 16
    for (const { rect, at } of STAIRS) {
      const [x0, z0, x1, z1] = rect
      const going = (x1 - x0) / steps
      for (let step = 0; step < steps; step++) {
        const rise = ((step + 1) * HOUSE.wallHeight) / steps
        const tread: Slab = { rect: [x0 + step * going, z0, x0 + (step + 1) * going, z1], at }
        box(this.plate, white, filling(tread, 0, rise)).castShadow = true
      }
    }

    this.lights.add(this.fill)
    for (let index = 0; index < 4; index++) {
      const lamp = new THREE.PointLight('#FFE2BD', 1.9, 5.5, 1.6)
      this.lamps.push(lamp)
      this.lights.add(lamp)
    }
    RectAreaLightUniformsLib.init()
    for (let index = 0; index < 4; index++) {
      const pane = new THREE.RectAreaLight('#EEF3FF', 11)
      pane.visible = false
      this.daylight.push(pane)
      this.plate.add(pane)
    }
  }

  /** Room names and areas, drawn once for the whole floor and laid on it. */
  private buildNames() {
    const wide = PLATE.x * 2 + 1
    const deep = PLATE.z * 2 + 1
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(wide * INK)
    canvas.height = Math.round(deep * INK)
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 8
    const draw = () => {
      const context = canvas.getContext('2d')!
      const family = getComputedStyle(document.body).fontFamily
      context.clearRect(0, 0, canvas.width, canvas.height)
      context.textAlign = 'center'
      context.fillStyle = NIGHT
      const write = (name: string, area: string | null, x: number, z: number, turn = 0) => {
        context.save()
        context.translate((x + wide / 2) * INK, (z + deep / 2) * INK)
        context.rotate(turn)
        context.font = `600 ${0.36 * INK}px ${family}`
        context.fillText(name, 0, 0)
        if (area) {
          context.font = `500 ${0.28 * INK}px ${family}`
          context.fillText(area, 0, 0.4 * INK)
        }
        context.restore()
      }
      for (const { unit, at } of HOMES) {
        // Each home's names read level from inside it, its outside wall at the top.
        const turn = Math.atan2(-at.c, at.d)
        for (const room of unit.rooms) write(room.name, room.area, ...onFloor(at, ...room.at), turn)
      }
      const middle = ({ rect: [x0, z0, x1, z1], at }: Slab) =>
        onFloor(at, (x0 + x1) / 2, (z0 + z1) / 2)
      for (const stair of STAIRS) write('Stair', null, ...middle(stair))
      write('Lift', null, ...middle(LIFTS[0]!))
      write('Lifts', null, ...middle(LIFTS[3]!))
      texture.needsUpdate = true
    }
    draw()
    document.fonts.ready.then(draw)
    const names = new THREE.Mesh(
      new THREE.PlaneGeometry(wide, deep),
      new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        fog: false,
      }),
    )
    names.rotation.x = -Math.PI / 2
    names.position.y = HOUSE.wallHeight + 0.12
    names.renderOrder = 1
    return names
  }

  /** Stands the furniture in every home. A model that fails to load leaves a gap. */
  async furnish() {
    const lamp = new THREE.MeshStandardMaterial({ color: '#FFFFFF', emissive: LAMP })
    const solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })
    await Promise.all(
      KINDS.map(async (kind) => {
        const { pieces, stood } = await furnish(
          kind.items,
          { solid, lamp },
          { tones: TONES, real: REAL },
        )
        const hung = new THREE.Group()
        await Promise.all(
          [...stood].map(async ([item, { holder, height }]) => {
            try {
              if (item.model === 'tv-stand') {
                const [picture, succulent] = await Promise.all([real(PICTURE), real(SUCCULENT)])
                picture.holder.position.set(0.42, height, 0)
                succulent.holder.position.set(-0.5, height, 0)
                holder.add(picture.holder, succulent.holder)
              }
              if (item.model === 'dining-table') {
                const pendant = await real(PENDANT)
                pendant.holder.position.set(
                  item.at[0],
                  HOUSE.wallHeight - pendant.height,
                  item.at[1],
                )
                hung.add(pendant.holder)
              }
            } catch {
              // Left out: the cabinet stands bare, or no lamp hangs over the table.
            }
          }),
        )
        HOMES.forEach((home, index) => {
          if (home.unit !== kind) return
          for (const piece of pieces) this.homes[index]!.add(piece.clone())
          this.ceilings[index]!.add(hung.clone())
        })
      }),
    )
  }

  /**
   * Folds the floors above `level` down by `open`: 0 leaves the tower whole, 1 leaves that
   * floor open to the sky. `built` puts the floor built in full in place of its outer walls.
   */
  cut(level: number, open: number, built: boolean) {
    const top = PODIUM + level * STEP + HOUSE.wallHeight
    const fold = lifted(top * open).multiply(new THREE.Matrix4().makeScale(1, 1 - open, 1))
    const gone = open > 0.999
    const moved = new THREE.Matrix4()
    for (const { mesh, base, level: floors, shell } of this.stacks) {
      base.forEach((matrix, index) => {
        const floor = floors[index]!
        if (open > 0 && floor > level) {
          mesh.setMatrixAt(index, gone ? ZERO : moved.multiplyMatrices(fold, matrix))
        } else if (built && shell && Math.abs(floor - level) < 0.999) {
          mesh.setMatrixAt(index, ZERO)
        } else {
          mesh.setMatrixAt(index, matrix)
        }
      })
      mesh.instanceMatrix.needsUpdate = true
    }
    this.crown.visible = !gone
    this.crown.position.y = top * open
    this.crown.scale.y = Math.max(1 - open, 0.0001)
    this.plate.visible = built
    this.plate.position.y = PODIUM + level * STEP
  }

  /** Tints one whole floor of the standing tower, as pointing at it does. */
  mark(floor: number | null) {
    this.band.visible = floor !== null
    if (floor !== null) this.band.position.y = PODIUM + floor * STEP - SLAB / 2
  }

  /** Closes one home under its ceiling and lights its lamps, for the walk inside it. */
  occupy(flat: number | null) {
    this.ceilings.forEach((ceiling, index) => {
      ceiling.visible = index === flat
    })
    this.lights.removeFromParent()
    for (const pane of this.daylight) pane.visible = false
    if (flat === null) return
    const { unit, at } = HOMES[flat]!
    this.panes
      .get(unit)!
      .slice(0, this.daylight.length)
      .forEach((pane, index) => {
        const light = this.daylight[index]!
        const nx = at.a * pane.nx + at.c * pane.nz
        const nz = at.b * pane.nx + at.d * pane.nz
        const [x, z] = onFloor(at, pane.x + pane.nx * 0.14, pane.z + pane.nz * 0.14)
        light.position.set(x, pane.y, z)
        light.rotation.y = Math.atan2(-nx, -nz)
        light.width = pane.w
        light.height = pane.h
        light.visible = true
      })
    this.fill.position.set(unit.w / 2, 2.3, unit.d / 2)
    this.lamps.forEach((lamp, index) => {
      lamp.position.set(...unit.lamps[index]!)
    })
    this.homes[flat]!.add(this.lights)
  }

  /** Marks one home on the open floor. */
  highlight(flat: number | null) {
    this.lid.visible = flat !== null
    if (flat === null) return
    const home = HOMES[flat]!
    this.lid.geometry = this.lids.get(home.unit)!
    this.lid.matrix.copy(lifted(HOUSE.wallHeight + 0.08).multiply(standing(home.at)))
  }

  /** How strongly the room names show: 1 on the open floor, 0 during the walk. */
  set naming(value: number) {
    this.names.material.opacity = value
    this.names.visible = value > 0.01
  }

  dispose() {
    this.names.material.map?.dispose()
    for (const lid of this.lids.values()) lid.dispose()
    this.group.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return
      node.geometry.dispose()
      for (const material of [node.material].flat()) material.dispose()
    })
  }
}
