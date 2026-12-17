import {
  doorPresetForWall,
  resolveRegionPack,
  type SiteNode,
  useScene,
  type WallNode,
  windowPresetForWall,
  type ZoneNode,
} from '@pascal-app/core'

function projectPack() {
  const { nodes, rootNodeIds } = useScene.getState()
  const site = rootNodeIds.map((id) => nodes[id]).find((n) => n?.type === 'site') as
    | SiteNode
    | undefined
  return resolveRegionPack(site?.region)
}

function zonesOnLevelOf(wall: WallNode) {
  return Object.values(useScene.getState().nodes).filter(
    (n): n is ZoneNode => n.type === 'zone' && n.parentId === wall.parentId,
  )
}

/** Door size from the project's region pack for this spot on the wall (P1-C01). */
export function regionDoorSize(wall: WallNode, alongWall: number) {
  const { width, height } = doorPresetForWall(projectPack(), wall, zonesOnLevelOf(wall), alongWall)
  return { width, height }
}

/** Window size and centre height for this spot on the wall: a ventilator beside a wet room. */
export function regionWindowSize(wall: WallNode, alongWall: number) {
  return windowPresetForWall(projectPack(), wall, zonesOnLevelOf(wall), alongWall)
}
