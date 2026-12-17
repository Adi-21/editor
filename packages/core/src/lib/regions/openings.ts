import { pointInPolygon } from '../../hooks/spatial-grid/spatial-grid-manager'
import type { WallNode } from '../../schema/nodes/wall'
import type { ZoneNode } from '../../schema/nodes/zone'
import { getWallThickness } from '../../systems/wall/wall-footprint'
import { findRoomType } from './rooms'
import type { RegionOpeningPreset, RegionPack } from './types'

// How far past each face of the wall to look for the room on that side.
const SIDE_PROBE = 0.1

/**
 * The region's door for a spot on a wall (P1-C01): the main door on a wall that faces
 * outside, the bathroom door where a wet room is on either side, otherwise the internal door.
 * `alongWall` is the door centre, in metres from the wall start; defaults to the middle.
 */
export function doorPresetForWall(
  pack: RegionPack,
  wall: WallNode,
  zones: ZoneNode[],
  alongWall?: number,
): RegionOpeningPreset {
  if (wall.frontSide === 'exterior' || wall.backSide === 'exterior') return pack.doors.main

  const dx = wall.end[0] - wall.start[0]
  const dy = wall.end[1] - wall.start[1]
  const length = Math.hypot(dx, dy)
  if (length < 1e-9) return pack.doors.bedroom
  const t = (alongWall ?? length / 2) / length
  const x = wall.start[0] + dx * t
  const y = wall.start[1] + dy * t
  const offset = getWallThickness(wall) / 2 + SIDE_PROBE
  const nx = (-dy / length) * offset
  const ny = (dx / length) * offset

  for (const [px, py] of [
    [x + nx, y + ny],
    [x - nx, y - ny],
  ] as const) {
    const zone = zones.find((z) => z.polygon.length >= 3 && pointInPolygon(px, py, z.polygon))
    if (zone && findRoomType(pack, zone.roomType)?.kind === 'wet') return pack.doors.bathroom
  }
  return pack.doors.bedroom
}

/** A window's height and centre height from the region's sill and head heights (P1-C01). */
export function windowPreset(pack: RegionPack): { height: number; centerY: number } {
  const { sillHeight, headHeight } = pack.windows
  return { height: headHeight - sillHeight, centerY: (sillHeight + headHeight) / 2 }
}
