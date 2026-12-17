import { pointInPolygon } from '../../hooks/spatial-grid/spatial-grid-manager'
import type { WallNode } from '../../schema/nodes/wall'
import type { ZoneNode } from '../../schema/nodes/zone'
import { getWallThickness } from '../../systems/wall/wall-footprint'
import { findRoomType, polygonArea } from './rooms'
import type { AreaPart, RegionPack } from './types'

export type AreaStatementFloor = {
  levelId: string
  name: string
  zones: ZoneNode[]
  walls: WallNode[]
}

// Square metres per statement id; null where the plan can't give it (no loading set, plot per floor).
export type AreaStatementValues = Record<string, number | null>

export type AreaStatement = {
  floors: Array<{
    levelId: string
    name: string
    values: AreaStatementValues
    // One row per flat outline on the floor (zones with zoneKind 'flat'); empty when none are drawn
    flats: Array<{ zoneId: string; name: string; values: AreaStatementValues }>
  }>
  total: AreaStatementValues
}

type Parts = Record<Exclude<AreaPart, 'plot'>, number>

const emptyParts = (): Parts => ({ rooms: 0, balconies: 0, 'internal-walls': 0, 'all-walls': 0 })

// ponytail: straight centreline × thickness, as a hand calculation does; curved walls use
// their chord and corners are counted once per wall. Use the mitred footprint if that's too rough.
function wallFootprint(wall: WallNode) {
  return (
    Math.hypot(wall.end[0] - wall.start[0], wall.end[1] - wall.start[1]) * getWallThickness(wall)
  )
}

// A wall facing outside on either side is external. Space detection leaves a wall between
// two rooms as 'unknown' on both sides (resolveWallSurfaceSides), so that's a partition.
const isInternal = (wall: WallNode) => wall.frontSide !== 'exterior' && wall.backSide !== 'exterior'

function addRoom(pack: RegionPack, parts: Parts, zone: ZoneNode) {
  const area = findRoomType(pack, zone.roomType)?.area
  if (area === 'open') return
  parts[area === 'balcony' ? 'balconies' : 'rooms'] += polygonArea(zone.polygon)
}

function addWall(parts: Parts, wall: WallNode, share: number) {
  const footprint = wallFootprint(wall) * share
  parts['all-walls'] += footprint
  if (isInternal(wall)) parts['internal-walls'] += footprint
}

const roomsOf = (floor: AreaStatementFloor) =>
  floor.zones.filter((z) => z.zoneKind !== 'flat' && z.polygon.length >= 3)

function measureFloor(pack: RegionPack, floor: AreaStatementFloor): Parts {
  const parts = emptyParts()
  for (const zone of roomsOf(floor)) addRoom(pack, parts, zone)
  for (const wall of floor.walls) addWall(parts, wall, 1)
  return parts
}

function centroid(ring: ReadonlyArray<readonly [number, number]>): [number, number] {
  let a = 0
  let cx = 0
  let cy = 0
  for (let i = 0; i < ring.length; i++) {
    const [x0, y0] = ring[i]!
    const [x1, y1] = ring[(i + 1) % ring.length]!
    const cross = x0 * y1 - x1 * y0
    a += cross
    cx += (x0 + x1) * cross
    cy += (y0 + y1) * cross
  }
  return Math.abs(a) < 1e-12 ? (ring[0]! as [number, number]) : [cx / (3 * a), cy / (3 * a)]
}

// The room on each side of a wall, sampled at a few points along it (a single midpoint can fall
// in the gap between two rooms).
function roomsEitherSide(
  wall: WallNode,
  rooms: ZoneNode[],
): [ZoneNode | undefined, ZoneNode | undefined] {
  const dx = wall.end[0] - wall.start[0]
  const dy = wall.end[1] - wall.start[1]
  const length = Math.hypot(dx, dy)
  if (length < 1e-9) return [undefined, undefined]
  const offset = getWallThickness(wall) / 2 + 0.1
  const nx = (-dy / length) * offset
  const ny = (dx / length) * offset
  const side = (sign: 1 | -1) => {
    for (const t of [0.5, 0.3, 0.7, 0.1, 0.9]) {
      const x = wall.start[0] + dx * t + sign * nx
      const y = wall.start[1] + dy * t + sign * ny
      const room = rooms.find((z) => pointInPolygon(x, y, z.polygon))
      if (room) return room
    }
    return undefined
  }
  return [side(1), side(-1)]
}

/**
 * One flat's share of a floor: the rooms whose centre is inside its outline, its own walls in
 * full, and half of any wall it shares with another flat or a common room.
 */
function measureFlat(pack: RegionPack, floor: AreaStatementFloor, flat: ZoneNode): Parts {
  const rooms = roomsOf(floor)
  const inFlat = new Set(
    rooms.filter((r) => pointInPolygon(...centroid(r.polygon), flat.polygon)).map((r) => r.id),
  )
  const parts = emptyParts()
  for (const room of rooms) if (inFlat.has(room.id)) addRoom(pack, parts, room)
  for (const wall of floor.walls) {
    const [a, b] = roomsEitherSide(wall, rooms)
    const aIn = !!a && inFlat.has(a.id)
    const bIn = !!b && inFlat.has(b.id)
    if (!aIn && !bIn) continue
    const other = aIn ? b : a
    addWall(parts, wall, aIn && bIn ? 1 : other ? 0.5 : 1)
  }
  return parts
}

function statementValues(
  pack: RegionPack,
  parts: Parts | null,
  plotArea: number | null,
  loadingPercent: number | undefined,
): AreaStatementValues {
  const values: AreaStatementValues = {}
  for (const s of pack.areaStatements) {
    let v: number | null = 0
    for (const part of s.adds ?? []) {
      if (part === 'plot') v = v === null || plotArea === null ? null : v + plotArea
      else v = v === null || !parts ? null : v + parts[part]
    }
    for (const id of s.sumOf ?? []) {
      const other = values[id]
      v = v === null || other === null || other === undefined ? null : v + other
    }
    if (s.loading)
      v = v === null || loadingPercent === undefined ? null : v * (1 + loadingPercent / 100)
    values[s.id] = v
  }
  return values
}

/**
 * The region's area statement for each floor and for the whole building (P1-D04), in m².
 * Which parts each line adds up is region data (`RegionAreaStatement.adds`), so nothing here
 * branches on the region.
 */
export function computeAreaStatement(
  pack: RegionPack,
  floors: AreaStatementFloor[],
  options: { loadingPercent?: number; plotArea?: number } = {},
): AreaStatement {
  const measured = floors.map((f) => measureFloor(pack, f))
  const sum: Parts = { rooms: 0, balconies: 0, 'internal-walls': 0, 'all-walls': 0 }
  for (const m of measured) for (const k of Object.keys(sum) as Array<keyof Parts>) sum[k] += m[k]
  return {
    floors: floors.map((f, i) => ({
      levelId: f.levelId,
      name: f.name,
      values: statementValues(pack, measured[i]!, null, options.loadingPercent),
      flats: f.zones
        .filter((z) => z.zoneKind === 'flat' && z.polygon.length >= 3)
        .map((flat) => ({
          zoneId: flat.id,
          name: flat.name,
          values: statementValues(pack, measureFlat(pack, f, flat), null, options.loadingPercent),
        })),
    })),
    total: statementValues(pack, sum, options.plotArea ?? null, options.loadingPercent),
  }
}
