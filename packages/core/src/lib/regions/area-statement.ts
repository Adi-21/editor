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
  floors: Array<{ levelId: string; name: string; values: AreaStatementValues }>
  total: AreaStatementValues
}

type Parts = Record<Exclude<AreaPart, 'plot'>, number>

function measureFloor(pack: RegionPack, floor: AreaStatementFloor): Parts {
  const parts: Parts = { rooms: 0, balconies: 0, 'internal-walls': 0, 'all-walls': 0 }
  for (const zone of floor.zones) {
    if (zone.polygon.length < 3) continue
    const area = findRoomType(pack, zone.roomType)?.area
    if (area === 'open') continue
    parts[area === 'balcony' ? 'balconies' : 'rooms'] += polygonArea(zone.polygon)
  }
  for (const wall of floor.walls) {
    // ponytail: straight centreline × thickness, as a hand calculation does; curved walls use
    // their chord and corners are counted once per wall. Use the mitred footprint if that's too rough.
    const footprint =
      Math.hypot(wall.end[0] - wall.start[0], wall.end[1] - wall.start[1]) * getWallThickness(wall)
    parts['all-walls'] += footprint
    // A wall facing outside on either side is external. Space detection leaves a wall between
    // two rooms as 'unknown' on both sides (resolveWallSurfaceSides), so that's a partition.
    if (wall.frontSide !== 'exterior' && wall.backSide !== 'exterior') {
      parts['internal-walls'] += footprint
    }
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
    })),
    total: statementValues(pack, sum, options.plotArea ?? null, options.loadingPercent),
  }
}
