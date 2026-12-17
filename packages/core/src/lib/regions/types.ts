import type { AreaUnit, LengthUnit } from '../units'

// Region packs are data, not code (ROADMAP G5). Adding a region means adding a pack.
// Every length is in metres and every area in square metres (G2); `units` only says how
// the region prefers them shown.

export type RegionId = 'IN' | 'AE'

export type RegionRoomType = {
  id: string
  label: string
  // 'wet' rooms get ventilators/small windows, 'service' rooms are back-of-house
  kind: 'living' | 'sleeping' | 'wet' | 'service' | 'outdoor' | 'circulation'
  // How the area statement counts it. Unset = an enclosed room.
  // 'balcony' = counted as balcony; 'open' = counted nowhere (open terrace, car porch).
  area?: 'balcony' | 'open'
}

// What an area statement line adds up (P1-D04). Walls are counted as centreline length × thickness.
export type AreaPart = 'rooms' | 'balconies' | 'internal-walls' | 'all-walls' | 'plot'

export type RegionOpeningPreset = {
  id: string
  label: string
  width: number
  height: number
  // Only set where the reference table gives a range rather than one value
  widthRange?: [number, number]
}

export type RegionAreaStatement = {
  id: string
  label: string
  // What kind of building this definition applies to
  appliesTo: 'apartment' | 'villa' | 'any'
  // Ids of the other statements this one adds up (e.g. UAE total = suite + balcony)
  sumOf?: string[]
  // Parts measured from the plan
  adds?: AreaPart[]
  // Multiply by (1 + the project's loading %): common areas shared out (super built-up)
  loading?: boolean
}

export type RegionStarter = {
  id: string
  label: string
  // Plot size in metres, when the starter is a plot
  plot?: { width: number; depth: number }
}

export type RegionPack = {
  id: RegionId
  name: string
  currency: 'INR' | 'AED'
  // The reference table holds typical values only. Confirm each with practising designers
  // before treating it as a default, and record what you learn in brain/decisions/.
  verified: boolean
  language: { first: string; later: string[]; rtl: boolean }
  units: {
    planLength: LengthUnit
    structureLength: LengthUnit
    area: AreaUnit
    salesArea: AreaUnit
  }
  walls: { external: number; internal: number }
  heights: { floorToFloor: number; ceiling: [number, number] }
  doors: { main: RegionOpeningPreset; bedroom: RegionOpeningPreset; bathroom: RegionOpeningPreset }
  windows: {
    sillHeight: number
    headHeight: number
    // Width a window gets when placed (typical; the reference table gives none)
    width: number
    // Small high window used instead on a wet room's wall; its top sits at headHeight
    ventilator?: { width: number; height: number }
  }
  roomTypes: RegionRoomType[]
  areaStatements: RegionAreaStatement[]
  starters: RegionStarter[]
  mustHaveAssets: string[]
  culturalLayer: { id: 'vastu' | 'privacy-zoning'; label: string; qiblaMarker: boolean }
}
