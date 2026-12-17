import { AE_PACK } from './ae'
import { IN_PACK } from './in'
import type { RegionId, RegionPack } from './types'

export {
  type AreaStatement,
  type AreaStatementFloor,
  type AreaStatementValues,
  computeAreaStatement,
} from './area-statement'
export {
  doorPresetForWall,
  type WindowPreset,
  windowPreset,
  windowPresetForWall,
} from './openings'
export { resolveProjectUnits, toggleUnitSystem } from './project-units'
export {
  applyRoomType,
  FLAT_COLOR,
  findRoomType,
  markAsFlat,
  polygonArea,
  ROOM_KIND_COLORS,
  roomSize,
} from './rooms'
export type {
  AreaPart,
  RegionAreaStatement,
  RegionId,
  RegionOpeningPreset,
  RegionPack,
  RegionRoomType,
  RegionStarter,
} from './types'

const PACKS: Record<RegionId, RegionPack> = { IN: IN_PACK, AE: AE_PACK }

export const REGION_IDS = Object.keys(PACKS) as RegionId[]

// Scenes saved before F-03 have no region; they were drawn with India defaults.
export const DEFAULT_REGION_ID: RegionId = 'IN'

export function isRegionId(value: unknown): value is RegionId {
  return typeof value === 'string' && Object.hasOwn(PACKS, value)
}

export function getRegionPack(id: RegionId): RegionPack {
  return PACKS[id]
}

export function listRegionPacks(): RegionPack[] {
  return REGION_IDS.map((id) => PACKS[id])
}

// Accepts whatever a saved scene or a URL holds and always returns a usable pack.
export function resolveRegionPack(id: unknown): RegionPack {
  return PACKS[isRegionId(id) ? id : DEFAULT_REGION_ID]
}
