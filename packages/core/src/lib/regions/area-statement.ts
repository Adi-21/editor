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
  // Each flat across the whole building: outlines with the same name on different floors (a
  // duplex) add up to one row. Names match ignoring case and surrounding spaces.
  flats: Array<{ name: string; floors: string[]; values: AreaStatementValues }>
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

// Points spread across a room (a grid over its bounds, kept where inside the room).
// ponytail: a 12 × 12 sample of coverage, exact enough to pick a flat; use polygon clipping if
// two flats ever split a room almost evenly.
function samplesInside(ring: ReadonlyArray<readonly [number, number]>): Array<[number, number]> {
  const xs = ring.map(([x]) => x)
  const ys = ring.map(([, y]) => y)
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const out: Array<[number, number]> = []
  const N = 12
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const x = x0 + ((x1 - x0) * (i + 0.5)) / N
      const y = y0 + ((y1 - y0) * (j + 0.5)) / N
      if (pointInPolygon(x, y, ring as Array<[number, number]>)) out.push([x, y])
    }
  }
  return out
}

/**
 * Each room belongs to exactly one flat: the outline covering most of it. Sampling the room's
 * area (not its centre) keeps an L-shaped room in its own flat and stops overlapping outlines
 * from counting a room twice.
 */
function flatOfEachRoom(rooms: ZoneNode[], flats: ZoneNode[]): Map<string, string> {
  const owner = new Map<string, string>()
  for (const room of rooms) {
    const points = samplesInside(room.polygon)
    let best: { id: string; hits: number } | null = null
    for (const flat of flats) {
      const hits = points.filter(([x, y]) => pointInPolygon(x, y, flat.polygon)).length
      if (hits > 0 && (!best || hits > best.hits)) best = { id: flat.id, hits }
    }
    if (best) owner.set(room.id, best.id)
  }
  return owner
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
 * One flat's share of a floor: the rooms it owns (see flatOfEachRoom), its own walls in
 * full, and half of any wall it shares with another flat or a common room.
 */
function measureFlat(
  pack: RegionPack,
  floor: AreaStatementFloor,
  flat: ZoneNode,
  owner: Map<string, string>,
): Parts {
  const rooms = roomsOf(floor)
  const inFlat = new Set(rooms.filter((r) => owner.get(r.id) === flat.id).map((r) => r.id))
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

function measureFlatsOnFloor(pack: RegionPack, floor: AreaStatementFloor) {
  const flats = floor.zones.filter((z) => z.zoneKind === 'flat' && z.polygon.length >= 3)
  const owner = flatOfEachRoom(roomsOf(floor), flats)
  return flats.map((flat) => ({ flat, parts: measureFlat(pack, floor, flat, owner) }))
}

const flatKey = (name: string) => name.trim().toLowerCase()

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
  const flatsByFloor = floors.map((f) => measureFlatsOnFloor(pack, f))
  const building = new Map<string, { name: string; floors: string[]; parts: Parts }>()
  flatsByFloor.forEach((rows, i) => {
    for (const { flat, parts } of rows) {
      const key = flatKey(flat.name)
      const entry = building.get(key) ?? { name: flat.name.trim(), floors: [], parts: emptyParts() }
      entry.floors.push(floors[i]!.name)
      for (const k of Object.keys(parts) as Array<keyof Parts>) entry.parts[k] += parts[k]
      building.set(key, entry)
    }
  })
  const sum: Parts = { rooms: 0, balconies: 0, 'internal-walls': 0, 'all-walls': 0 }
  for (const m of measured) for (const k of Object.keys(sum) as Array<keyof Parts>) sum[k] += m[k]
  return {
    floors: floors.map((f, i) => ({
      levelId: f.levelId,
      name: f.name,
      values: statementValues(pack, measured[i]!, null, options.loadingPercent),
      flats: flatsByFloor[i]!.map(({ flat, parts }) => ({
        zoneId: flat.id,
        name: flat.name,
        values: statementValues(pack, parts, null, options.loadingPercent),
      })),
    })),
    total: statementValues(pack, sum, options.plotArea ?? null, options.loadingPercent),
    flats: [...building.values()].map(({ name, floors: on, parts }) => ({
      name,
      floors: on,
      values: statementValues(pack, parts, null, options.loadingPercent),
    })),
  }
}
