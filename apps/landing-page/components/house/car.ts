import * as THREE from 'three'
import { standing } from './models'

/** The model is in its maker's units. This brings it to metres. */
const SCALE = 0.02964
const PAINT = '#FBF7F1'

/**
 * The car: a scanned SUV in Plaster paint with the MetaSiti mark on both front doors.
 * It stands on y = 0 with its middle at the origin and its nose towards +z.
 */
export async function brandedCar() {
  const body = await standing('defender', SCALE)
  const car = new THREE.Group()
  car.add(body)
  body.traverse((node) => {
    const mesh = node as THREE.Mesh
    if (!mesh.isMesh) return
    const material = mesh.material as THREE.MeshStandardMaterial
    // The car wears this brand's mark, so the maker's own badges come off.
    if (/logo/.test(material.name)) mesh.visible = false
    if (material.name.endsWith('body_1')) {
      material.map = null
      material.color.set(PAINT)
      material.roughness = 0.28
      material.metalness = 0.35
    }
  })

  const artwork = new THREE.TextureLoader().load('/brand/livery.png')
  artwork.colorSpace = THREE.SRGBColorSpace
  artwork.anisotropy = 8
  const livery = new THREE.MeshStandardMaterial({
    map: artwork,
    transparent: true,
    roughness: 0.4,
    polygonOffset: true,
    polygonOffsetFactor: -4,
  })
  // The doors are found by looking: a ray from each side lands on the panel the mark goes on.
  car.updateMatrixWorld(true)
  const probe = new THREE.Raycaster()
  for (const side of [1, -1]) {
    probe.set(new THREE.Vector3(side * 3, 0.98, 0.42), new THREE.Vector3(-side, 0, 0))
    const [hit] = probe.intersectObject(body, true)
    if (!hit) continue
    const mark = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.96 * (475 / 1758)), livery)
    mark.position.set(hit.point.x + side * 0.004, 0.98, 0.42)
    mark.rotation.y = (side * Math.PI) / 2
    car.add(mark)
  }
  return car
}
