import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { type Run, SERVICES, type Service } from './layout'

const UP = new THREE.Vector3(0, 1, 0)

/** The part of the chapter each service takes to run in: [from, to]. */
const TURNS: Record<keyof typeof SERVICES, readonly [number, number]> = {
  power: [0.03, 0.46],
  cold: [0.34, 0.68],
  hot: [0.46, 0.76],
  drain: [0.62, 0.98],
}

/**
 * One service as a single mesh. Every point carries how many metres of line lie between it
 * and the start, so the whole service can be drawn in up to any length.
 */
function lay({ runs, bore }: Service) {
  const reached = new Map<string, number>()
  const parts: THREE.BufferGeometry[] = []
  const stamp = (part: THREE.BufferGeometry, along: (index: number) => number) => {
    const metres = new Float32Array(part.attributes.position!.count)
    for (let index = 0; index < metres.length; index++) metres[index] = along(index)
    part.setAttribute('along', new THREE.BufferAttribute(metres, 1))
    return part
  }
  let length = 0
  for (const run of runs as Run[]) {
    let along = reached.get(run[0]!.join()) ?? 0
    for (let corner = 1; corner < run.length; corner++) {
      const from = new THREE.Vector3(...run[corner - 1]!)
      const to = new THREE.Vector3(...run[corner]!)
      const span = from.distanceTo(to)
      const start = along
      const pipe = new THREE.CylinderGeometry(bore, bore, span, 10, 1, true)
      const height = pipe.attributes.position!
      stamp(pipe, (index) => start + height.getY(index) + span / 2)
      pipe.applyQuaternion(
        new THREE.Quaternion().setFromUnitVectors(UP, to.clone().sub(from).normalize()),
      )
      pipe.translate(...from.clone().lerp(to, 0.5).toArray())
      along += span
      const key = run[corner]!.join()
      if (!reached.has(key)) reached.set(key, along)
      // An elbow at each corner, and a fitting where the line ends.
      const last = corner === run.length - 1
      const end = along
      const joint = stamp(new THREE.SphereGeometry(last ? bore * 2.3 : bore, 12, 8), () => end)
      joint.translate(to.x, to.y, to.z)
      parts.push(pipe, joint)
    }
    length = Math.max(length, along)
  }
  return { geometry: mergeGeometries(parts), length }
}

/** Shows a line only as far as `drawn` metres from its start. */
function drawnTo(material: THREE.MeshBasicMaterial, drawn: { value: number }) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.drawn = drawn
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float along;\nvarying float vAlong;',
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlong = along;')
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float drawn;\nvarying float vAlong;',
      )
      .replace('#include <map_fragment>', '#include <map_fragment>\nif (vAlong > drawn) discard;')
  }
  return material
}

/** The wiring and pipes of the house, which run in along their routes as `show` goes from 0 to 1. */
export class Services {
  group = new THREE.Group()
  private lines: { drawn: { value: number }; length: number; turn: readonly [number, number] }[] =
    []

  constructor() {
    for (const [key, service] of Object.entries(SERVICES)) {
      const { geometry, length } = lay(service)
      const drawn = { value: 0 }
      const solid = new THREE.Mesh(
        geometry,
        drawnTo(
          new THREE.MeshBasicMaterial({ color: service.ink, toneMapped: false, fog: false }),
          drawn,
        ),
      )
      // Drawn again faintly over everything, so a line shows where a floor or a sofa hides it.
      const through = new THREE.Mesh(
        geometry,
        drawnTo(
          new THREE.MeshBasicMaterial({
            color: service.ink,
            toneMapped: false,
            fog: false,
            transparent: true,
            opacity: 0.3,
            depthTest: false,
            depthWrite: false,
          }),
          drawn,
        ),
      )
      through.renderOrder = 5
      this.group.add(solid, through)
      this.lines.push({ drawn, length, turn: TURNS[key as keyof typeof SERVICES] })
    }
    this.group.visible = false
  }

  show(amount: number) {
    this.group.visible = amount > 0.001
    for (const { drawn, length, turn } of this.lines) {
      drawn.value = length * THREE.MathUtils.clamp((amount - turn[0]) / (turn[1] - turn[0]), 0, 1)
    }
  }
}
