import * as THREE from 'three'
import { scatter } from './sky'

/**
 * Real trees, baked to cut-outs: metres wide and tall, and where the trunk meets the
 * ground across the picture. Each is drawn as one upright card that turns to face the camera.
 */
const KINDS = {
  'olive-a': { width: 4.229, height: 3.422, root: 0.481 },
  'olive-b': { width: 4.78, height: 5.037, root: 0.506 },
  ash: { width: 2.934, height: 4.558, root: 0.448 },
  canopy: { width: 24.523, height: 19.552, root: 0.532 },
  jacaranda: { width: 24.523, height: 19.552, root: 0.532 },
  palm: { width: 5.446, height: 7.64, root: 0.323 },
  bushes: { width: 4.8, height: 2.351, root: 0.504 },
  'fern-a': { width: 1.003, height: 0.432, root: 0.471 },
} as const

export type PlantKind = keyof typeof KINDS
/** [kind, x, z, size as a multiple of the real plant, height of its foot]. */
export type Planting = readonly [kind: PlantKind, x: number, z: number, size: number, y?: number]

const pictures = new Map<PlantKind, THREE.Texture>()

function picture(kind: PlantKind) {
  let hit = pictures.get(kind)
  if (!hit) {
    hit = new THREE.TextureLoader().load(`/plants/${kind}.webp`)
    hit.colorSpace = THREE.SRGBColorSpace
    hit.anisotropy = 4
    pictures.set(kind, hit)
  }
  return hit
}

/** Stands each card up facing the camera (or the sun, for its shadow) and lets its top sway. */
function upright(material: THREE.Material, time: { value: number }, grow: { value: number }) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.swayTime = time
    shader.uniforms.grow = grow
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float swayTime;\nuniform float grow;',
      )
      .replace(
        '#include <project_vertex>',
        `vec3 rootAt = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz;
        float grown = length(instanceMatrix[0].xyz) * grow;
        float mirror = fract(sin(dot(rootAt.xz, vec2(12.9898, 78.233))) * 43758.5453) > 0.5 ? 1.0 : -1.0;
        // The foot of a card can sit a hair under zero, and a root of that would lose the whole card.
        float up = max(transformed.y, 0.0) * grown;
        float sway = sin(swayTime * 0.9 + rootAt.x * 0.37 + rootAt.z * 0.23) * 0.004 * up * sqrt(up);
        vec3 side = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
        vec3 placed = rootAt + side * (transformed.x * grown * mirror + sway) + vec3(0.0, up, 0.0);
        vec4 mvPosition = viewMatrix * vec4(placed, 1.0);
        gl_Position = projectionMatrix * mvPosition;`,
      )
    // Leaves near the ground sit in the tree's own shade.
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
      diffuseColor.rgb *= 0.5 + 0.5 * smoothstep( 0.0, 0.8, vMapUv.y );`,
    )
  }
  return material
}

/** A planting plan drawn as cards: one draw call for each kind of plant. */
export class Plants {
  readonly group = new THREE.Group()
  /** The daylight on the leaves. Set it each frame from the sun and sky. */
  readonly light = new THREE.Color(1, 1, 1)
  /** Seconds, for the sway. */
  readonly time = { value: 0 }
  /** 0 has every plant down in the ground, 1 has it full size. */
  readonly grow = { value: 1 }
  private materials: THREE.MeshBasicMaterial[] = []

  constructor(planting: readonly Planting[]) {
    const kinds = [...new Set(planting.map(([kind]) => kind))]
    const random = scatter(71)
    const place = new THREE.Object3D()
    const shade = new THREE.Color()
    for (const kind of kinds) {
      const { width, height, root } = KINDS[kind]
      const card = new THREE.PlaneGeometry(width, height)
      card.translate(width * (0.5 - root), height / 2, 0)
      const map = picture(kind)
      const material = upright(
        new THREE.MeshBasicMaterial({
          map,
          // Low, so thin leaves survive the texture's smaller copies and trees stay full far off.
          alphaTest: 0.25,
          side: THREE.DoubleSide,
          toneMapped: false,
        }),
        this.time,
        this.grow,
      ) as THREE.MeshBasicMaterial
      this.materials.push(material)
      const these = planting.filter((plant) => plant[0] === kind)
      const mesh = new THREE.InstancedMesh(card, material, these.length)
      these.forEach(([, x, z, size, y = 0], index) => {
        place.position.set(x, y, z)
        place.scale.setScalar(size)
        place.updateMatrix()
        mesh.setMatrixAt(index, place.matrix)
        const tone = 0.86 + random() * 0.22
        mesh.setColorAt(index, shade.setRGB(tone, tone * (0.97 + random() * 0.06), tone * 0.96))
      })
      mesh.customDepthMaterial = upright(
        new THREE.MeshDepthMaterial({
          depthPacking: THREE.RGBADepthPacking,
          map,
          alphaTest: 0.25,
          side: THREE.DoubleSide,
        }),
        this.time,
        this.grow,
      )
      mesh.castShadow = true
      mesh.frustumCulled = false
      this.group.add(mesh)
    }
  }

  update() {
    for (const material of this.materials) material.color.copy(this.light)
  }

  dispose() {
    for (const material of this.materials) material.dispose()
    this.group.traverse((node) => (node as THREE.Mesh).geometry?.dispose())
  }
}

/** A loose ring of trees round a middle point, thinning with distance. `open` leaves a gap for the view. */
export function woodland(
  seed: number,
  count: number,
  middle: readonly [number, number],
  reach: readonly [number, number],
  open: readonly [number, number] | null,
  keep: (x: number, z: number) => boolean = () => true,
): Planting[] {
  const random = scatter(seed)
  const kinds: [PlantKind, number, number][] = [
    ['canopy', 0.42, 0.34],
    ['canopy', 0.5, 0.3],
    ['ash', 1.7, 0.9],
    ['olive-b', 1.5, 0.8],
    ['jacaranda', 0.4, 0.2],
    ['palm', 1.1, 0.5],
  ]
  const weights = [0.34, 0.22, 0.2, 0.12, 0.06, 0.06]
  const trees: Planting[] = []
  let tries = 0
  while (trees.length < count && tries++ < count * 20) {
    const around = random() * Math.PI * 2
    const degrees = (around * 180) / Math.PI
    if (open && degrees > open[0] && degrees < open[1]) continue
    const far = reach[0] + random() ** 1.5 * (reach[1] - reach[0])
    const x = middle[0] + Math.cos(around) * far
    const z = middle[1] + Math.sin(around) * far
    if (!keep(x, z)) continue
    let pick = random()
    let index = 0
    while (pick > weights[index]! && index < weights.length - 1) pick -= weights[index++]!
    const [kind, size, spread] = kinds[index]!
    trees.push([kind, x, z, size + random() * spread])
  }
  return trees
}
