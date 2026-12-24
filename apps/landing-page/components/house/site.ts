import * as THREE from 'three'
import { brandedCar } from './car'
import { type Paint, photoSurface, standing } from './models'
import { type Planting, Plants, woodland } from './plants'

const DEG = Math.PI / 180
const GROUND = -0.17
const PAVED = -0.13

/** The light traffic car, painted by where each face sits: tyres, hubs, glass, then the body. */
export const carPaint: Paint = ({ x, y, z }) => {
  for (const axle of [-1.2, 1.5]) {
    const fromHub = Math.hypot(z - axle, y - 0.36)
    if (fromHub < 0.38 && Math.abs(x) > 0.56) return fromHub < 0.2 ? '#B8B4C6' : '#231F36'
  }
  if (y > 1.07 && Math.abs(x) < 0.9) return '#2B2750'
  if (y < 0.2) return '#231F36'
  return '#F7F5FB'
}

const POOL = { x0: -10.6, x1: -4.2, z0: 3.6, z1: 9.4 }
const TERRACE = { x0: 13.5, x1: 20.3, z0: 0.6, z1: 8.6 }
/** Where the car waits out of sight, and where it parks. It drives west along the forecourt. */
const DRIVE = { from: 44, to: 14.6, z: 13.7 }

/** Palms by the house, olives and ash near the terraces, big trees behind, hedging at the walls. */
const PLANTING: Planting[] = [
  ['palm', 22, 9.8, 1.2],
  ['palm', -3.4, -2.6, 1.3],
  ['palm', -14.2, 12.4, 0.95],
  ['olive-b', -4.2, 13.4, 0.8],
  ['ash', 16.4, -3.4, 1.5],
  ['canopy', -8.5, -8.5, 0.5],
  ['canopy', -0.5, -11, 0.58],
  ['canopy', 7.5, -9.6, 0.5],
  ['canopy', 15, -12, 0.56],
  ['canopy', 23, -8, 0.52],
  ['canopy', -18, -1, 0.54],
  ['canopy', -21, 9, 0.48],
  ['canopy', 31, -15, 0.62],
  ['canopy', -27, -13, 0.62],
  ['jacaranda', 27, 2.5, 0.42],
  ['jacaranda', -15, -6, 0.46],
  ['olive-b', 22.2, 3.4, 0.95],
  ['olive-a', -13.4, 3.2, 1.1],
  ['ash', -12.8, 8.6, 1.05],
  ['bushes', 8, 9.9, 0.42],
  ['bushes', 10.6, 9.9, 0.4],
  ['bushes', 12.95, 9.2, 0.38],
  ['bushes', -1, 1.6, 0.42],
  ['bushes', -1, 3.4, 0.38],
  ['bushes', -2.6, 16.9, 0.5],
  ['bushes', 5.2, 16.9, 0.46],
  ['bushes', 26, 16.9, 0.5],
  ['bushes', 1.9, 11.1, 0.27, PAVED - GROUND + 0.38],
  ['bushes', 5.3, 11.1, 0.27, PAVED - GROUND + 0.38],
  ['fern-a', -11.2, 10.9, 1.6],
  ['fern-a', -3.4, 3, 1.5],
  ['fern-a', -11.3, 3.1, 1.7],
  ['fern-a', 13.2, 0.4, 1.5],
  ['fern-a', 20.6, 8.8, 1.6],
]

const GARDEN_LIGHTS: [number, number][] = [
  [-2.1, 6.2],
  [-2.1, 9],
  [-2.1, 11.9],
  [3, 11.9],
  [8.2, 11.9],
  [13, 16.3],
  [1, 16.3],
  [-11.4, 11.9],
  [13.2, 8.9],
  [20.6, 0.4],
]
const STREET_LAMPS: [number, number][] = [
  [24.5, 11.2],
  [38.5, 11.2],
]
const LANTERN = 3.42

export type SiteState = {
  /** 0 hides the plot, 1 shows it. */
  fade: number
  /** 0 leaves the car waiting at the road, 1 has it parked. */
  drive: number
  /** How bright the lamps are, 0 to 1. */
  glow: number
  /** Seconds, for the leaves. Held still when motion is reduced. */
  time: number
  /** The daylight on the leaves at this hour. */
  leaf: THREE.Color
}

/** A soft round glow, for lamps seen from afar and the pools of light under them. */
export function glowTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const context = canvas.getContext('2d')
  if (context) {
    const fall = context.createRadialGradient(64, 64, 0, 64, 64, 64)
    fall.addColorStop(0, 'rgba(255, 255, 255, 1)')
    fall.addColorStop(0.25, 'rgba(255, 255, 255, 0.45)')
    fall.addColorStop(1, 'rgba(255, 255, 255, 0)')
    context.fillStyle = fall
    context.fillRect(0, 0, 128, 128)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

/** Breaks up a tiling ground photo with a second, much larger reading of the same picture. */
export function unrepeated(material: THREE.MeshStandardMaterial) {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
      diffuseColor.rgb *= ( 0.6 + 3.0 * texture2D( map, vMapUv * 0.23 ).g )
        * ( 0.55 + 2.6 * texture2D( map, vMapUv * 0.031 ).g );`,
    )
  }
  return material
}

/** The plot round the house: lawn, forecourt, pool, terraces, planting and the car. */
export class Site {
  readonly group = new THREE.Group()
  private faders: { material: THREE.Material; full: number; clear: boolean }[] = []
  private owned: THREE.Texture[] = []
  private plants = new Plants([
    ...PLANTING,
    // The camera stands to the south-east, so that side stays open.
    ...woodland(29, 170, [6, 4.5], [46, 270], [0, 110]),
  ])
  private car = new THREE.Group()
  private glow = glowTexture()
  private lampMaterial = new THREE.MeshStandardMaterial({ color: '#FFFFFF', emissive: '#FFC27D' })
  private pools = new THREE.MeshBasicMaterial({
    map: this.glow,
    color: '#FFC27D',
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  })
  private halo = new THREE.SpriteMaterial({
    map: this.glow,
    color: '#FFD9A8',
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  })
  private headlamps = this.halo.clone()
  private taillamps = this.halo.clone()
  private water = new THREE.MeshStandardMaterial({
    color: '#3FA7BD',
    emissive: '#49C6DC',
    roughness: 0.04,
    metalness: 0.1,
  })
  private beam = new THREE.PointLight('#FFE9C8', 0, 10, 1.6)
  private poolLight = new THREE.PointLight('#62D4E8', 0, 12, 1.5)

  /** The lights the plot throws. The scene holds them, so they stay when the plot is hidden. */
  readonly lights = [this.beam, this.poolLight]

  constructor() {
    this.group.visible = false
    this.owned.push(this.glow)
    this.headlamps.color.set('#FFF3DC')
    this.taillamps.color.set('#FF4660')
    this.fading(this.lampMaterial)
    this.fading(this.water)
    this.buildGround()
    this.buildPool()
    this.buildLights()
    this.plants.group.position.y = GROUND
    this.car.position.set(DRIVE.from, PAVED, DRIVE.z)
    this.car.rotation.y = -Math.PI / 2
    this.group.add(this.plants.group, this.car)
  }

  private fading<T extends THREE.Material>(material: T) {
    this.faders.push({ material, full: material.opacity, clear: material.transparent })
    return material
  }

  private slab(
    material: THREE.Material,
    x0: number,
    x1: number,
    z0: number,
    z1: number,
    top: number,
    depth = 0.04,
  ) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, depth, z1 - z0), material)
    mesh.position.set((x0 + x1) / 2, top - depth / 2, (z0 + z1) / 2)
    mesh.receiveShadow = true
    this.group.add(mesh)
    return mesh
  }

  private surface(name: string, width: number, depth: number, metres: number, roughness: number) {
    const material = photoSurface(name, width, depth, metres, roughness)
    this.owned.push(material.map!, material.normalMap!)
    return this.fading(material)
  }

  private buildGround() {
    const turf = this.surface('grass', 1520, 1520, 4, 1)
    turf.color.set('#B4AE9C')
    turf.normalScale.setScalar(0.6)
    const lawn = new THREE.Mesh(new THREE.CircleGeometry(760, 64), unrepeated(turf))
    lawn.rotation.x = -Math.PI / 2
    lawn.position.set(6, GROUND, 4.5)
    lawn.receiveShadow = true
    this.group.add(lawn)

    const paved = (x0: number, x1: number, z0: number, z1: number) =>
      this.slab(this.surface('paving', x1 - x0, z1 - z0, 2.4, 0.82), x0, x1, z0, z1, PAVED)
    // Forecourt and drive, the path round to the pool, the step up to the deck, the east terrace.
    paved(-2.8, 51, 11.6, 15.9)
    paved(-2.8, -0.5, 4.4, 11.6)
    paved(2.6, 4.6, 10.64, 11.6)
    paved(TERRACE.x0, TERRACE.x1, TERRACE.z0, TERRACE.z1)
    paved(15.4, 17.4, TERRACE.z1, 11.6)

    this.slab(this.surface('asphalt', 7.5, 520, 5, 0.9), 51, 58.5, -260, 260, PAVED)
    const paint = this.fading(new THREE.MeshStandardMaterial({ color: '#E8E6EE', roughness: 0.7 }))
    const dashes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.01, 3), paint, 44)
    const place = new THREE.Object3D()
    for (let index = 0; index < 44; index++) {
      place.position.set(54.75, PAVED + 0.006, -193.5 + index * 9)
      place.updateMatrix()
      dashes.setMatrixAt(index, place.matrix)
    }
    this.group.add(dashes)
  }

  private buildPool() {
    const { x0, x1, z0, z1 } = POOL
    const width = x1 - x0 + 2.2
    const depth = z1 - z0 + 3.2
    const stone = this.surface('paving', width, depth, 1.6, 0.6)
    stone.color.set('#F4F1EC')
    const deck = this.slab(stone, x0 - 1, x1 + 1.2, z0 - 1, z1 + 2.2, PAVED + 0.02, 0.08)
    deck.castShadow = true
    this.slab(this.water, x0, x1, z0, z1, PAVED + 0.035, 0.02)
    this.poolLight.position.set((x0 + x1) / 2, 0.5, (z0 + z1) / 2)
  }

  /** Low garden lights, and the pool of light each one and each street lamp throws at night. */
  private buildLights() {
    const post = new THREE.CylinderGeometry(0.035, 0.035, 0.46, 10)
    const cap = new THREE.CylinderGeometry(0.04, 0.04, 0.09, 10)
    const metal = this.fading(
      new THREE.MeshStandardMaterial({ color: '#2C2A33', roughness: 0.45, metalness: 0.6 }),
    )
    for (const [x, z] of GARDEN_LIGHTS) {
      const stem = new THREE.Mesh(post, metal)
      stem.position.set(x, GROUND + 0.23, z)
      const lamp = new THREE.Mesh(cap, this.lampMaterial)
      lamp.position.set(x, GROUND + 0.5, z)
      this.group.add(stem, lamp)
    }

    const spots: [number, number, number][] = [
      ...GARDEN_LIGHTS.map(([x, z]): [number, number, number] => [x, z, 2.6]),
      ...STREET_LAMPS.map(([x, z]): [number, number, number] => [x, z, 9]),
    ]
    const flat = new THREE.PlaneGeometry(1, 1)
    flat.rotateX(-Math.PI / 2)
    const pools = new THREE.InstancedMesh(flat, this.pools, spots.length)
    const place = new THREE.Object3D()
    spots.forEach(([x, z, wide], index) => {
      place.position.set(x, PAVED + 0.03, z)
      place.scale.setScalar(wide)
      place.updateMatrix()
      pools.setMatrixAt(index, place.matrix)
    })
    pools.renderOrder = 2
    this.group.add(pools)
    for (const [x, z] of STREET_LAMPS) {
      const halo = new THREE.Sprite(this.halo)
      halo.position.set(x, GROUND + LANTERN, z)
      halo.scale.setScalar(1.5)
      this.group.add(halo)
    }
  }

  /** Fades a model in and out with the rest of the plot. */
  private adopt(model: THREE.Object3D) {
    model.traverse((node) => {
      const mesh = node as THREE.Mesh
      if (mesh.isMesh) this.fading(mesh.material as THREE.Material)
    })
    return model
  }

  /** Stands a model on the ground with the middle of its footprint at `x`, `z`. */
  private async stand(name: string, x: number, z: number, turn = 0, scale = 1, y = PAVED) {
    const model = await standing(name, scale).catch(() => null)
    if (!model) return
    model.rotation.y = turn * DEG
    model.position.set(x, y, z)
    this.group.add(this.adopt(model))
  }

  /** Brings in the garden furniture and the street lamps. */
  async load() {
    await Promise.all([
      this.stand('lounger', -9.7, 10.55, 180, 0.0089, PAVED + 0.02),
      this.stand('lounger', -8.5, 10.55, 180, 0.0089, PAVED + 0.02),
      this.stand('parasol', -8.4, 10.5, 0, 1, PAVED + 0.02),
      this.stand('lounge-set', 16.9, 4.7, 90),
      this.stand('planter', 1.9, 11.1),
      this.stand('planter', 5.3, 11.1),
      ...STREET_LAMPS.map(([x, z]) => this.stand('street-lamp', x, z, 0, 1, GROUND)),
    ])
  }

  /** Brings in the car. */
  async buildCar() {
    const car = await brandedCar().catch(() => null)
    if (!car) return
    this.car.add(this.adopt(car))
    for (const side of [1, -1]) {
      const front = new THREE.Sprite(this.headlamps)
      front.position.set(side * 0.74, 0.98, 2.5)
      front.scale.setScalar(0.7)
      const rear = new THREE.Sprite(this.taillamps)
      rear.position.set(side * 0.86, 1.12, -2.52)
      rear.scale.setScalar(0.45)
      this.car.add(front, rear)
    }
  }

  update({ fade, drive, glow, time, leaf }: SiteState) {
    this.group.visible = fade > 0.004
    if (!this.group.visible) {
      for (const light of this.lights) light.intensity = 0
      return
    }
    for (const { material, full, clear } of this.faders) {
      material.transparent = clear || fade < 0.999
      material.opacity = full * fade
    }
    this.plants.grow.value = THREE.MathUtils.smoothstep(fade, 0.1, 1)
    this.plants.time.value = time
    this.plants.light.copy(leaf)
    this.plants.update()
    this.lampMaterial.emissiveIntensity = glow * 3
    this.pools.opacity = glow * 0.34 * fade
    this.halo.opacity = glow * fade
    this.headlamps.opacity = glow * fade
    this.taillamps.opacity = (0.12 + glow * 0.7) * fade
    this.water.emissiveIntensity = 0.04 + glow * 0.5
    this.beam.intensity = glow * 14 * fade
    this.poolLight.intensity = glow * 16 * fade
    // The car slows as it arrives.
    const arrived = 1 - (1 - drive) ** 3
    this.car.position.x = THREE.MathUtils.lerp(DRIVE.from, DRIVE.to, arrived)
    this.beam.position.set(this.car.position.x - 3.6, PAVED + 0.7, DRIVE.z)
  }

  dispose() {
    for (const texture of this.owned) texture.dispose()
    this.plants.dispose()
  }
}
