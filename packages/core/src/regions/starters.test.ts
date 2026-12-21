import { describe, expect, test } from 'bun:test'
import { getRegionPack } from '../lib/regions'
import {
  findStarter,
  REGION_STARTERS,
  type RegionId,
  starterBuiltArea,
  starterFootprint,
  starterFootprintOffset,
  starterPlotArea,
  starterSetbacks,
  startersForRegion,
  typicalIndianSetbacks,
} from './starters'

const FEET = 0.3048
const SQ_FEET = FEET * FEET

function sqFt(squareMetres: number): number {
  return Number((squareMetres / SQ_FEET).toFixed(0))
}

const everyStarter = (Object.keys(REGION_STARTERS) as RegionId[]).flatMap(
  (region) => REGION_STARTERS[region],
)

describe('the catalogue', () => {
  test('covers what the roadmap asks for', () => {
    expect(startersForRegion('IN').map((starter) => starter.name)).toEqual([
      '20 × 30 ft plot',
      '30 × 40 ft plot',
      '30 × 50 ft plot',
      '40 × 60 ft plot',
    ])
    expect(startersForRegion('AE').map((starter) => starter.id)).toEqual([
      'ae-studio',
      'ae-1br',
      'ae-2br',
      'ae-3br',
      'ae-townhouse',
      'ae-villa',
    ])
  })

  test('has unique ids, and finds them by id', () => {
    const ids = everyStarter.map((starter) => starter.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(findStarter('in-plot-30x40')?.region).toBe('IN')
    expect(findStarter('ae-villa')?.levels).toBe(2)
    expect(findStarter('nothing-like-this')).toBeUndefined()
  })

  test('every starter can actually be built on', () => {
    for (const starter of everyStarter) {
      const footprint = starterFootprint(starter)
      expect(footprint).not.toBeNull()
      // A metre and a half each way is the smallest thing worth calling a
      // building; anything less means the setbacks have eaten the plot.
      expect(footprint?.width).toBeGreaterThan(1.5)
      expect(footprint?.depth).toBeGreaterThan(1.5)
    }
  })

  test("each region's starters are built with its region pack's walls and floor height (G5)", () => {
    for (const region of ['IN', 'AE'] as const) {
      const pack = getRegionPack(region)
      for (const starter of startersForRegion(region)) {
        expect(starter.externalWall).toBe(pack.walls.external)
        expect(starter.internalWall).toBe(pack.walls.internal)
        expect(starter.floorHeight).toBe(pack.heights.floorToFloor)
      }
    }
    // The two markets really do differ; a shared default would pass the loop above.
    expect(getRegionPack('IN').walls.external).not.toBe(getRegionPack('AE').walls.external)
  })
})

describe('Indian plots', () => {
  test('are the size they are named, to the inch', () => {
    const plot = starterPlotArea(findStarter('in-plot-30x40')!)
    expect(sqFt(plot ?? 0)).toBe(1200)
    expect(sqFt(starterPlotArea(findStarter('in-plot-20x30')!) ?? 0)).toBe(600)
    expect(sqFt(starterPlotArea(findStarter('in-plot-40x60')!) ?? 0)).toBe(2400)
  })

  test('take their setbacks from the plot size', () => {
    // 600 sq ft = 55.7 m², the small band: built to both side boundaries.
    expect(starterSetbacks(findStarter('in-plot-20x30')!)).toEqual({
      front: 1.5,
      rear: 1,
      side: 0,
    })
    // 1200 sq ft = 111 m².
    expect(starterSetbacks(findStarter('in-plot-30x40')!)).toEqual({
      front: 3,
      rear: 1.5,
      side: 1,
    })
    // 2400 sq ft = 223 m².
    expect(starterSetbacks(findStarter('in-plot-40x60')!)).toEqual({
      front: 4.5,
      rear: 3,
      side: 1.5,
    })
  })

  test('a small plot is built to its side boundaries, so the footprint is the full width', () => {
    const starter = findStarter('in-plot-20x30')!
    const footprint = starterFootprint(starter)!
    expect(footprint.width).toBeCloseTo(20 * FEET, 6)
    expect(footprint.depth).toBeCloseTo(30 * FEET - 1.5 - 1, 6)
  })

  test('the house sits back from the road by the difference in setbacks', () => {
    // Front 3.0 against rear 1.5 means the footprint centre moves 0.75m back.
    expect(starterFootprintOffset(findStarter('in-plot-30x40')!)).toEqual([0, 0.75])
    // Front 1.5 against rear 1.0.
    expect(starterFootprintOffset(findStarter('in-plot-20x30')!)).toEqual([0, 0.25])
  })

  test('ground coverage stays in the range a sanction would pass', () => {
    for (const starter of startersForRegion('IN')) {
      const coverage = (starterBuiltArea(starter) ?? 0) / (starterPlotArea(starter) ?? 1)
      expect(coverage).toBeGreaterThan(0.4)
      expect(coverage).toBeLessThan(0.78)
    }
  })
})

describe('UAE units', () => {
  test('apartments are their own footprint, with no land', () => {
    const studio = findStarter('ae-studio')!
    expect(starterPlotArea(studio)).toBeNull()
    expect(starterSetbacks(studio)).toBeNull()
    expect(sqFt(starterBuiltArea(studio) ?? 0)).toBe(484)
    expect(starterFootprintOffset(studio)).toEqual([0, 0])
  })

  test('grow by bedroom count', () => {
    const areas = ['ae-studio', 'ae-1br', 'ae-2br', 'ae-3br'].map(
      (id) => starterBuiltArea(findStarter(id)!) ?? 0,
    )
    expect(areas).toEqual([...areas].sort((a, b) => a - b))
  })

  test('a G+1 villa counts both floors in its built area', () => {
    const villa = findStarter('ae-villa')!
    const footprint = starterFootprint(villa)!
    expect(footprint).toEqual({ width: 13, depth: 16 })
    expect(starterBuiltArea(villa)).toBeCloseTo(13 * 16 * 2, 6)
  })

  test('a townhouse shares its side walls, so it uses the full plot width', () => {
    const townhouse = findStarter('ae-townhouse')!
    expect(starterFootprint(townhouse)?.width).toBe(9)
  })
})

describe('the setback table', () => {
  test('opens up as the plot grows', () => {
    const bands = [50, 150, 300, 900].map(typicalIndianSetbacks)
    for (let i = 1; i < bands.length; i += 1) {
      expect(bands[i]!.front).toBeGreaterThan(bands[i - 1]!.front)
      expect(bands[i]!.rear).toBeGreaterThan(bands[i - 1]!.rear)
      expect(bands[i]!.side).toBeGreaterThanOrEqual(bands[i - 1]!.side)
    }
  })

  test('keeps the front setback the deepest, which is what faces the road', () => {
    for (const area of [50, 100, 101, 200, 201, 500, 501, 2000]) {
      const setbacks = typicalIndianSetbacks(area)
      expect(setbacks.front).toBeGreaterThanOrEqual(setbacks.rear)
      expect(setbacks.rear).toBeGreaterThanOrEqual(setbacks.side)
    }
  })
})
