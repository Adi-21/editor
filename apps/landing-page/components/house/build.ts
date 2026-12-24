import * as THREE from 'three'
import type { Item, Real, Tone, Wall } from './layout'
import { loadModel, loadScene, type Paint, tinted } from './models'

const DEG = Math.PI / 180
const OAK = '#DDB49A'
const LEAF = '#46724B'

export type Tones = Record<Tone, Paint>

const TONES: Tones = {
  white: () => '#FBFAFF',
  lilac: () => '#C2B5F0',
  oak: () => OAK,
  bed: ({ y }) => (y < 0.3 ? OAK : '#FBFAFF'),
  plant: ({ y, height }) => (y < Math.min(0.3, height * 0.24) ? '#C98F73' : LEAF),
  island: ({ y, height }) => (y > height - 0.06 ? '#3B3166' : '#FBFAFF'),
  steel: () => '#A9A5B8',
  dark: () => '#3B3166',
  shade: ({ y, height }) => (y > height * 0.72 ? '#C2B5F0' : '#FBFAFF'),
}

export type WallMaterials = {
  wall: THREE.Material
  /** The strip along the top of a wall. Left out where a floor sits on it. */
  cap?: THREE.Material
  white: THREE.Material
  glass: THREE.Material
  /** Skirting boards, door frames and window boards. Left out, a wall stands bare. */
  trim?: THREE.Material
  door?: THREE.Material
}

/** One wall with its windows, sliding doors and door leaves, standing on y = 0. */
export function buildWall(wall: Wall, wallHeight: number, materials: WallMaterials) {
  const { white, glass, trim } = materials
  const group = new THREE.Group()
  const dx = wall.b[0] - wall.a[0]
  const dz = wall.b[1] - wall.a[1]
  const length = Math.hypot(dx, dz)
  const height = wall.h ?? wallHeight
  const thickness = wall.t
  group.position.set(wall.a[0], 0, wall.a[1])
  group.rotation.y = -Math.atan2(dz, dx)

  const box = (
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    material: THREE.Material,
    depth = thickness,
  ) => {
    if (x1 - x0 < 0.001 || y1 - y0 < 0.001) return
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, depth), material)
    mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0)
    mesh.castShadow = material !== glass
    mesh.receiveShadow = material === white || material === trim
    group.add(mesh)
  }
  const skirt = (x0: number, x1: number) => {
    if (trim && !wall.h) box(x0, x1, 0, 0.09, trim, thickness + 0.024)
  }
  const frame = (x0: number, x1: number, y0: number, y1: number, mullions: number) => {
    const rail = 0.06
    const depth = thickness + 0.05
    box(x0, x1, y0, y0 + rail, white, depth)
    box(x0, x1, y1 - rail, y1, white, depth)
    for (let i = 0; i <= mullions + 1; i++) {
      const x = x0 + ((x1 - x0 - rail) * i) / (mullions + 1)
      box(x, x + rail, y0, y1, white, depth)
    }
    box(x0, x1, y0, y1, glass, 0.02)
  }

  const half = thickness / 2
  let cursor = -half
  for (const opening of [...(wall.open ?? [])].sort((p, q) => p.at - q.at)) {
    const start = opening.at
    const end = opening.at + opening.w
    box(cursor, start, 0, height, materials.wall)
    skirt(cursor, start)
    if (opening.kind === 'window') {
      const sill = opening.sill ?? 0.9
      const head = 2.1
      box(start, end, 0, sill, materials.wall)
      box(start, end, head, height, materials.wall)
      frame(start, end, sill, head, 1)
      skirt(start, end)
      if (trim) box(start - 0.03, end + 0.03, sill - 0.03, sill, trim, thickness + 0.1)
    } else if (opening.kind === 'slider') {
      box(start, end, 2.2, height, materials.wall)
      frame(start, end, 0, 2.2, 2)
    } else {
      box(start, end, 2.1, height, materials.wall)
      const hinge = new THREE.Group()
      const atEnd = opening.hinge === 'end'
      hinge.position.set(atEnd ? end : start, 0, 0)
      if (trim) {
        const deep = thickness + 0.04
        box(start - 0.06, start + 0.012, 0, 2.16, trim, deep)
        box(end - 0.012, end + 0.06, 0, 2.16, trim, deep)
        box(start + 0.012, end - 0.012, 2.088, 2.16, trim, deep)
      }
      const leaf = new THREE.Mesh(
        new THREE.BoxGeometry(opening.w - 0.04, 2.05, 0.04),
        materials.door ?? white,
      )
      leaf.position.set(((atEnd ? -1 : 1) * (opening.w - 0.04)) / 2, 1.025, 0)
      leaf.castShadow = true
      hinge.add(leaf)
      hinge.rotation.y = (atEnd ? 1 : -1) * (opening.swing ?? 1) * 78 * DEG
      group.add(hinge)
    }
    cursor = end
  }
  box(cursor, length + half, 0, height, materials.wall)
  skirt(cursor, length + half)

  if (materials.cap) {
    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(length + thickness, 0.05, thickness + 0.02),
      materials.cap,
    )
    cap.position.set(length / 2, height + 0.025, 0)
    cap.castShadow = true
    group.add(cap)
  }
  return group
}

export type Footprint = { item: Item; w: number; d: number }

/** Brightens a material's darkest tones `by` times and leaves the rest as photographed. */
function lifted(material: THREE.Material, by: number) {
  material.customProgramCacheKey = () => `lifted ${by}`
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
      float tone = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
      diffuseColor.rgb *= mix(${by.toFixed(2)}, 1.0, smoothstep(0.03, 0.16, tone));`,
    )
  }
}

/** One scanned piece standing on y = 0 with the middle of its footprint at the origin. */
export async function real({ model, wide, deep, high, turn = 0, lift }: Real) {
  const scene = await loadScene(model)
  // A sheet of glass arrives as a solid sheet over whatever is behind it, so it is left out.
  scene.traverse((node) => {
    const material = (node as THREE.Mesh).material as THREE.Material | undefined
    if (material?.transparent) node.visible = false
    else if (material && lift) lifted(material, lift)
  })
  const box = new THREE.Box3().setFromObject(scene)
  const size = box.getSize(new THREE.Vector3())
  const middle = box.getCenter(new THREE.Vector3())
  const scale = wide / size.x
  scene.position.set(-middle.x, -box.min.y, -middle.z)
  const piece = new THREE.Group()
  piece.add(scene)
  piece.scale.set(scale, high ? high / size.y : scale, deep ? deep / size.z : scale)
  piece.rotation.y = turn * DEG
  const holder = new THREE.Group()
  holder.add(piece)
  const across = size.x * piece.scale.x
  const along = size.z * piece.scale.z
  const sideways = Math.abs(turn) % 180 === 90
  return {
    holder,
    height: size.y * piece.scale.y,
    w: sideways ? along : across,
    d: sideways ? across : along,
  }
}

/**
 * Loads the models these pieces need and stands each piece where the layout puts it. A kind
 * named in `real` is a scanned piece with its own materials, the rest are drawn and tinted.
 * A model that fails to load leaves a gap in the room, not a broken page.
 */
export async function furnish(
  items: Item[],
  materials: { solid: THREE.Material; lamp: THREE.Material },
  { tones = TONES, real: scanned = {} }: { tones?: Tones; real?: Record<string, Real> } = {},
) {
  const loaded = new Map<string, THREE.BufferGeometry>()
  const stood = new Map<Item, Awaited<ReturnType<typeof real>>>()
  const drawn = items.filter((item) => !scanned[item.model])
  await Promise.all([
    ...[...new Set(drawn.map((item) => item.model))].map(async (model) => {
      try {
        loaded.set(model, await loadModel(model))
      } catch {
        // Left out: the room keeps a gap where this piece would stand.
      }
    }),
    ...items.map(async (item) => {
      const piece = scanned[item.model]
      if (!piece) return
      try {
        stood.set(item, await real(piece))
      } catch {
        // Left out, as above.
      }
    }),
  ])
  const tints = new Map<string, THREE.BufferGeometry>()
  const pieces: THREE.Object3D[] = []
  const footprints: Footprint[] = []
  for (const item of items) {
    const piece = stood.get(item)
    if (piece) {
      piece.holder.position.set(item.at[0], 0, item.at[1])
      piece.holder.rotation.y = -(item.rot ?? 0) * DEG
      pieces.push(piece.holder)
      if (!item.noPlan) footprints.push({ item, w: piece.w, d: piece.d })
      continue
    }
    const base = loaded.get(item.model)
    if (!base) continue
    const key = `${item.model}:${item.tone}`
    let geometry = tints.get(key)
    if (!geometry) {
      geometry = tinted(base, tones[item.tone])
      tints.set(key, geometry)
    }
    const lamp = item.model.endsWith('-lamp')
    const mesh = new THREE.Mesh(geometry, lamp ? materials.lamp : materials.solid)
    const scale = item.scale ?? 1
    mesh.position.set(item.at[0], item.y ?? 0, item.at[1])
    mesh.rotation.y = -(item.rot ?? 0) * DEG
    mesh.scale.setScalar(scale)
    mesh.castShadow = true
    mesh.receiveShadow = true
    pieces.push(mesh)
    const size = base.boundingBox!.getSize(new THREE.Vector3())
    if (!item.noPlan) footprints.push({ item, w: size.x * scale, d: size.z * scale })
  }
  return { pieces, footprints, stood }
}
