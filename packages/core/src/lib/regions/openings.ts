import { pointInPolygon } from '../../hooks/spatial-grid/spatial-grid-manager'
import type { WallNode } from '../../schema/nodes/wall'
import type { ZoneNode } from '../../schema/nodes/zone'
import { getWallThickness } from '../../systems/wall/wall-footprint'
import { findRoomType } from './rooms'
import type { RegionOpeningPreset, RegionPack, RegionRoomType } from './types'

// How far past each face of the wall to look for the room on that side.
const SIDE_PROBE = 0.1

// The room on each side of a wall at a spot `alongWall` metres from its start (middle if unset).
function roomsBeside(
  pack: RegionPack,
  wall: WallNode,
  zones: ZoneNode[],
  alongWall?: number,
): RegionRoomType[] {
  const dx = wall.end[0] - wall.start[0]
  const dy = wall.end[1] - wall.start[1]
  const length = Math.hypot(dx, dy)
  if (length < 1e-9) return []
  const t = (alongWall ?? length / 2) / length
  const x = wall.start[0] + dx * t
  const y = wall.start[1] + dy * t
  const offset = getWallThickness(wall) / 2 + SIDE_PROBE
  const nx = (-dy / length) * offset
  const ny = (dx / length) * offset
  const found: RegionRoomType[] = []
  for (const [px, py] of [
    [x + nx, y + ny],
    [x - nx, y - ny],
  ] as const) {
    const zone = zones.find((z) => z.polygon.length >= 3 && pointInPolygon(px, py, z.polygon))
    const type = zone && findRoomType(pack, zone.roomType)
    if (type) found.push(type)
  }
  return found
}

/**
 * The region's door for a spot on a wall (P1-C01): the main door on a wall that faces
 * outside, the bathroom door where a wet room is on either side, otherwise the internal door.
 */
export function doorPresetForWall(
  pack: RegionPack,
  wall: WallNode,
  zones: ZoneNode[],
  alongWall?: number,
): RegionOpeningPreset {
  if (wall.frontSide === 'exterior' || wall.backSide === 'exterior') return pack.doors.main
  return roomsBeside(pack, wall, zones, alongWall).some((r) => r.kind === 'wet')
    ? pack.doors.bathroom
    : pack.doors.bedroom
}

export type WindowPreset = { width: number; height: number; centerY: number }

/** A normal window from the region's width, sill and head heights (P1-C01). */
export function windowPreset(pack: RegionPack): WindowPreset {
  const { sillHeight, headHeight, width } = pack.windows
  return { width, height: headHeight - sillHeight, centerY: (sillHeight + headHeight) / 2 }
}

/**
 * The region's window for a spot on a wall: a ventilator (small, high, top at the head height)
 * where a wet room is on either side and the region uses them, otherwise a normal window.
 */
export function windowPresetForWall(
  pack: RegionPack,
  wall: WallNode,
  zones: ZoneNode[],
  alongWall?: number,
): WindowPreset {
  const vent = pack.windows.ventilator
  if (vent && roomsBeside(pack, wall, zones, alongWall).some((r) => r.kind === 'wet')) {
    return { ...vent, centerY: pack.windows.headHeight - vent.height / 2 }
  }
  return windowPreset(pack)
}
