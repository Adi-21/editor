import {
  doorPresetForWall,
  resolveRegionPack,
  type SiteNode,
  useScene,
  type WallNode,
  windowPreset,
  type ZoneNode,
} from '@pascal-app/core'

function projectPack() {
  const { nodes, rootNodeIds } = useScene.getState()
  const site = rootNodeIds.map((id) => nodes[id]).find((n) => n?.type === 'site') as
    | SiteNode
    | undefined
  return resolveRegionPack(site?.region)
}

/** Door size from the project's region pack for this spot on the wall (P1-C01). */
export function regionDoorSize(wall: WallNode, alongWall: number) {
  const zones = Object.values(useScene.getState().nodes).filter(
    (n): n is ZoneNode => n.type === 'zone' && n.parentId === wall.parentId,
  )
  const { width, height } = doorPresetForWall(projectPack(), wall, zones, alongWall)
  return { width, height }
}

/** Window height and centre height from the project's region pack (P1-C01). */
export function regionWindowSize() {
  return windowPreset(projectPack())
}
