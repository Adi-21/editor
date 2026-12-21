import {
  starterFootprint,
  starterFootprintOffset,
  type StarterSpec,
} from '@pascal-app/core'
import type { SceneGraph } from '../../../../../lib/scene'
import { buildStarter } from '../templates/builders'

/**
 * Turns a region starter (P1-H01) into a scene. The catalogue itself is
 * region data in core; the scene graph is built here, next to the template
 * builders, because `SceneGraph` is an editor type.
 */
export function buildStarterScene(spec: StarterSpec): SceneGraph {
  const footprint = starterFootprint(spec)
  if (!footprint) {
    throw new Error(`Starter "${spec.id}" has no buildable footprint`)
  }

  return buildStarter({
    plot: spec.plot ?? null,
    footprint,
    footprintOffset: starterFootprintOffset(spec),
    levels: spec.levels,
    floorHeight: spec.floorHeight,
    externalWall: spec.externalWall,
  })
}
