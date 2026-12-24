import * as THREE from 'three'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

/**
 * One triangle as its paint sees it: its middle in the model's own metres, with y
 * measured from the model's foot, and `u`, the colour slot the model's author gave it.
 */
export type Face = { x: number; y: number; z: number; height: number; u: number }
export type Paint = (face: Face) => string

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const cache = new Map<string, Promise<THREE.BufferGeometry>>()
const scenes = new Map<string, Promise<THREE.Group>>()
const textures = new Map<string, THREE.Texture>()

/** A scanned or modelled object with its own materials. Every caller gets its own copy to place. */
export function loadScene(name: string): Promise<THREE.Group> {
  let hit = scenes.get(name)
  if (!hit) {
    hit = loader.loadAsync(`/models/${name}.glb`).then((gltf) => gltf.scene)
    scenes.set(name, hit)
  }
  return hit.then((scene) => {
    const copy = scene.clone(true)
    copy.traverse((node) => {
      const mesh = node as THREE.Mesh
      if (!mesh.isMesh) return
      mesh.material = (mesh.material as THREE.Material).clone()
      mesh.castShadow = true
      mesh.receiveShadow = true
    })
    return copy
  })
}

/** A model standing on y = 0 with the middle of its footprint at the origin, at this scale. */
export async function standing(name: string, scale = 1) {
  const model = await loadScene(name)
  const box = new THREE.Box3().setFromObject(model)
  const middle = box.getCenter(new THREE.Vector3())
  model.position.set(-middle.x, -box.min.y, -middle.z)
  const holder = new THREE.Group()
  holder.add(model)
  holder.scale.setScalar(scale)
  return holder
}

/** A tiling photo texture from /tex, shared by every scene on the page. Names ending -n are normal maps. */
export function loadTexture(name: string) {
  let hit = textures.get(name)
  if (!hit) {
    hit = new THREE.TextureLoader().load(`/tex/${name}.webp`)
    hit.wrapS = THREE.RepeatWrapping
    hit.wrapT = THREE.RepeatWrapping
    hit.anisotropy = 8
    if (!name.endsWith('-n')) hit.colorSpace = THREE.SRGBColorSpace
    textures.set(name, hit)
  }
  return hit
}

/** A photographed surface with its relief, tiled so one tile covers `metres` of a slab this big. */
export function photoSurface(
  name: string,
  width: number,
  depth: number,
  metres: number,
  roughness: number,
) {
  const tile = (texture: THREE.Texture) => {
    const map = texture.clone()
    map.repeat.set(width / metres, depth / metres)
    return map
  }
  return new THREE.MeshStandardMaterial({
    map: tile(loadTexture(name)),
    normalMap: tile(loadTexture(`${name}-n`)),
    roughness,
  })
}

/**
 * Lays a photo texture over box-built geometry by where each face sits in the world, so
 * boards and slates keep one size on every wall. The photo is divided by its own `mean`
 * colour, so it gives the grain and the material's colour still sets the tone. `mix`
 * fades it in over the plain colour.
 */
export function worldMapped(
  material: THREE.MeshStandardMaterial,
  texture: THREE.Texture,
  mean: string,
  metres: number,
  mix: { value: number },
) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.worldMap = { value: texture }
    shader.uniforms.worldMix = mix
    shader.uniforms.worldScale = { value: 1 / metres }
    shader.uniforms.worldMean = { value: new THREE.Color(mean) }
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vWorldAt;\nvarying vec3 vWorldFacing;',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvWorldAt = (modelMatrix * vec4(position, 1.0)).xyz;\nvWorldFacing = normalize(mat3(modelMatrix) * normal);',
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform sampler2D worldMap;\nuniform float worldMix;\nuniform float worldScale;\nuniform vec3 worldMean;\nvarying vec3 vWorldAt;\nvarying vec3 vWorldFacing;',
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec3 facing = abs(vWorldFacing);
        vec2 worldUv = facing.y > 0.5 ? vWorldAt.xz : facing.x > facing.z ? vWorldAt.zy : vWorldAt.xy;
        diffuseColor.rgb *= mix(vec3(1.0), texture2D(worldMap, worldUv * worldScale).rgb / worldMean, worldMix);`,
      )
  }
  return material
}

/** One merged geometry per model, shared by every scene on the page. */
export function loadModel(name: string): Promise<THREE.BufferGeometry> {
  let hit = cache.get(name)
  if (!hit) {
    hit = loader.loadAsync(`/models/${name}.glb`).then((gltf) => {
      const parts: THREE.BufferGeometry[] = []
      gltf.scene.updateWorldMatrix(true, true)
      gltf.scene.traverse((node) => {
        const mesh = node as THREE.Mesh
        if (!mesh.isMesh) return
        const part = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld).toNonIndexed()
        if (!part.attributes.normal) part.computeVertexNormals()
        parts.push(part)
      })
      const count = parts.reduce((sum, part) => sum + part.attributes.position!.count, 0)
      const position = new Float32Array(count * 3)
      const normal = new Float32Array(count * 3)
      const uv = new Float32Array(count * 2)
      let offset = 0
      for (const part of parts) {
        position.set(part.attributes.position!.array as Float32Array, offset * 3)
        normal.set(part.attributes.normal!.array as Float32Array, offset * 3)
        if (part.attributes.uv) uv.set(part.attributes.uv.array as Float32Array, offset * 2)
        offset += part.attributes.position!.count
      }
      const merged = new THREE.BufferGeometry()
      merged.setAttribute('position', new THREE.BufferAttribute(position, 3))
      merged.setAttribute('normal', new THREE.BufferAttribute(normal, 3))
      merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
      merged.computeBoundingBox()
      return merged
    })
    cache.set(name, hit)
  }
  return hit
}

/** A copy of the model coloured face by face, so a boundary never smears across a triangle. */
export function tinted(base: THREE.BufferGeometry, paint: Paint) {
  const geometry = base.clone()
  const position = geometry.attributes.position!
  const uv = geometry.attributes.uv!
  const box = base.boundingBox!
  const height = box.max.y - box.min.y
  const colors = new Float32Array(position.count * 3)
  const color = new THREE.Color()
  const middle = (read: (i: number) => number, i: number) =>
    (read(i) + read(i + 1) + read(i + 2)) / 3
  for (let i = 0; i < position.count; i += 3) {
    color.set(
      paint({
        x: middle((k) => position.getX(k), i),
        y: middle((k) => position.getY(k), i) - box.min.y,
        z: middle((k) => position.getZ(k), i),
        height,
        u: uv.getX(i),
      }),
    )
    for (let k = 0; k < 3; k++) color.toArray(colors, (i + k) * 3)
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return geometry
}
