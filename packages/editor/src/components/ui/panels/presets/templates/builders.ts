import {
  BuildingNode,
  CeilingNode,
  LevelNode,
  SiteNode,
  SlabNode,
  WallNode,
} from '@pascal-app/core'

import type { SceneGraph } from '../../../../../lib/scene'

export interface RoomSpec {
  width: number
  depth: number
  height?: number
  palette?: string[]
}

function rectanglePolygon(halfW: number, halfD: number): [number, number][] {
  return [
    [-halfW, -halfD],
    [halfW, -halfD],
    [halfW, halfD],
    [-halfW, halfD],
  ]
}

export function buildRoom({ width, depth, height = 2.7, palette }: RoomSpec): SceneGraph {
  const halfW = width / 2
  const halfD = depth / 2

  const level0 = LevelNode.parse({ level: 0, children: [] })

  // Children are referenced by id, and every child also carries `parentId`.
  // Both directions are load-bearing: 2D traverses `children`, while the 3D
  // wall system groups walls by `parentId` and drops any wall without one
  // (`packages/viewer/src/systems/wall/wall-system.tsx`), and `resolveLevelId`
  // walks the parent chain to find a wall's level.
  const walls = [
    WallNode.parse({ start: [-halfW, halfD], end: [halfW, halfD], height, parentId: level0.id }),
    WallNode.parse({ start: [halfW, halfD], end: [halfW, -halfD], height, parentId: level0.id }),
    WallNode.parse({ start: [halfW, -halfD], end: [-halfW, -halfD], height, parentId: level0.id }),
    WallNode.parse({ start: [-halfW, -halfD], end: [-halfW, halfD], height, parentId: level0.id }),
  ]

  const polygon = rectanglePolygon(halfW, halfD)

  const slab = SlabNode.parse({ polygon, parentId: level0.id })
  const ceiling = CeilingNode.parse({ polygon, height, parentId: level0.id })

  level0.children = [...walls.map((w) => w.id), slab.id, ceiling.id]

  const building = BuildingNode.parse({ children: [level0.id] })
  level0.parentId = building.id

  const site = SiteNode.parse({
    children: [building.id],
    metadata: palette ? { palette } : {},
  })
  building.parentId = site.id

  const nodes: Record<string, unknown> = {
    [site.id]: site,
    [building.id]: building,
    [level0.id]: level0,
    [slab.id]: slab,
    [ceiling.id]: ceiling,
  }
  for (const wall of walls) nodes[wall.id] = wall

  return {
    nodes,
    rootNodeIds: [site.id],
  }
}

export interface StarterGraphSpec {
  plot: { width: number; depth: number } | null
  footprint: { width: number; depth: number }
  /** Where the footprint's centre sits on the plot, in metres. */
  footprintOffset: readonly [number, number]
  levels: number
  floorHeight: number
  externalWall: number
}

/**
 * A starting scene from a region starter (P1-H01): the land as the site
 * boundary, and the buildable footprint as a shell on every floor. What goes
 * inside it is the point of the exercise, so there are no internal walls —
 * the BHK layouts are P1-H02.
 */
export function buildStarter({
  plot,
  footprint,
  footprintOffset,
  levels,
  floorHeight,
  externalWall,
}: StarterGraphSpec): SceneGraph {
  const halfW = footprint.width / 2
  const halfD = footprint.depth / 2
  const [offsetX, offsetY] = footprintOffset

  const corner = (x: number, y: number): [number, number] => [x + offsetX, y + offsetY]
  const corners = [
    corner(-halfW, halfD),
    corner(halfW, halfD),
    corner(halfW, -halfD),
    corner(-halfW, -halfD),
  ]
  const polygon = corners.map(([x, y]) => [x, y] as [number, number])

  const building = BuildingNode.parse({ children: [] })
  const nodes: Record<string, unknown> = { [building.id]: building }
  const levelIds: string[] = []

  for (let index = 0; index < levels; index += 1) {
    const level = LevelNode.parse({ level: index, children: [], parentId: building.id })

    // Both directions are load-bearing: 2D walks `children`, the 3D wall
    // system groups by `parentId` (see `buildRoom` above).
    const walls = corners.map((start, cornerIndex) =>
      WallNode.parse({
        start,
        end: corners[(cornerIndex + 1) % corners.length] as [number, number],
        height: floorHeight,
        thickness: externalWall,
        parentId: level.id,
      }),
    )
    const slab = SlabNode.parse({ polygon, parentId: level.id })
    const ceiling = CeilingNode.parse({ polygon, height: floorHeight, parentId: level.id })

    level.children = [...walls.map((wall) => wall.id), slab.id, ceiling.id]
    for (const wall of walls) nodes[wall.id] = wall
    nodes[slab.id] = slab
    nodes[ceiling.id] = ceiling
    nodes[level.id] = level
    levelIds.push(level.id)
  }

  building.children = levelIds as typeof building.children

  // No plot means an apartment, which is sold as the unit and has no land of
  // its own — the unit's own outline stands in for the property line.
  const siteHalfW = (plot?.width ?? footprint.width) / 2
  const siteHalfD = (plot?.depth ?? footprint.depth) / 2
  const site = SiteNode.parse({
    children: [building.id],
    polygon: { type: 'polygon', points: rectanglePolygon(siteHalfW, siteHalfD) },
  })
  building.parentId = site.id
  nodes[site.id] = site

  return { nodes, rootNodeIds: [site.id] }
}
