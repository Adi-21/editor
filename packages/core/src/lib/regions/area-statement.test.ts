import { describe, expect, test } from 'bun:test'
import { WallNode } from '../../schema/nodes/wall'
import { ZoneNode } from '../../schema/nodes/zone'
import { detectSpacesForLevel } from '../space-detection'
import { computeAreaStatement } from './area-statement'
import { getRegionPack } from './index'

// One floor of a small flat, worked out by hand.
// Rooms (inside faces of walls): living 4 × 3 = 12, bedroom 3 × 3 = 9 (x 4.115–7.115) → 21 m²
// Balcony 3 × 1.5 = 4.5 m²
// External walls, 0.23 thick, centrelines 0.115 outside the rooms:
//   2 × 7.46 (x −0.115 to 7.345) + 2 × 3.23 (y −0.115 to 3.115) = 21.38 m × 0.23 = 4.9174 m²
// Internal wall between living and bedroom: 3 m × 0.115 = 0.345 m²
const rect = (x0: number, y0: number, x1: number, y1: number): Array<[number, number]> => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
]
const zone = (name: string, roomType: string, polygon: Array<[number, number]>) =>
  ZoneNode.parse({ type: 'zone', name, roomType, polygon })
const wall = (
  start: [number, number],
  end: [number, number],
  thickness: number,
  sides: 'interior' | 'exterior',
) =>
  WallNode.parse({
    type: 'wall',
    start,
    end,
    thickness,
    frontSide: 'interior',
    backSide: sides,
  })

const floor = {
  levelId: 'level_0',
  name: 'Ground',
  zones: [
    zone('Living', 'hall', rect(0, 0, 4, 3)),
    zone('Bedroom', 'bedroom', rect(4.115, 0, 7.115, 3)),
    zone('Balcony', 'balcony', rect(0, 3.23, 3, 4.73)),
  ],
  walls: [
    wall([-0.115, -0.115], [7.345, -0.115], 0.23, 'exterior'),
    wall([7.345, -0.115], [7.345, 3.115], 0.23, 'exterior'),
    wall([7.345, 3.115], [-0.115, 3.115], 0.23, 'exterior'),
    wall([-0.115, 3.115], [-0.115, -0.115], 0.23, 'exterior'),
    wall([4.0575, 0], [4.0575, 3], 0.115, 'interior'),
  ],
}
const EXTERNAL = (7.46 + 7.46 + 3.23 + 3.23) * 0.23
const INTERNAL = 3 * 0.115

describe('area statement, India (RERA)', () => {
  const pack = getRegionPack('IN')

  test('carpet = rooms + internal walls; built-up adds external walls and balconies', () => {
    const s = computeAreaStatement(pack, [floor])
    expect(s.total.carpet).toBeCloseTo(21 + INTERNAL, 4)
    expect(s.total['built-up']).toBeCloseTo(21 + INTERNAL + EXTERNAL + 4.5, 4)
  })

  test('super built-up needs a loading figure; it is left blank until someone gives one', () => {
    expect(computeAreaStatement(pack, [floor]).total['super-built-up']).toBeNull()
    const s = computeAreaStatement(pack, [floor], { loadingPercent: 30 })
    expect(s.total['super-built-up']).toBeCloseTo((21 + INTERNAL + EXTERNAL + 4.5) * 1.3, 4)
  })

  test('per floor, and the total is the sum of the floors', () => {
    const upper = { ...floor, levelId: 'level_1', name: 'First' }
    const s = computeAreaStatement(pack, [floor, upper])
    expect(s.floors.map((f) => f.levelId)).toEqual(['level_0', 'level_1'])
    expect(s.floors[1]!.values.carpet).toBeCloseTo(21 + INTERNAL, 4)
    expect(s.total.carpet).toBeCloseTo(2 * (21 + INTERNAL), 4)
  })

  test('open areas (terrace, car porch) count nowhere; a zone without a type counts as a room', () => {
    const extra = {
      ...floor,
      zones: [
        ...floor.zones,
        zone('Terrace', 'terrace', rect(10, 0, 14, 4)),
        ZoneNode.parse({ type: 'zone', name: 'Zone 9', polygon: rect(20, 0, 21, 1) }),
      ],
    }
    expect(computeAreaStatement(pack, [extra]).total.carpet).toBeCloseTo(21 + INTERNAL + 1, 4)
  })
})

describe('area statement, UAE', () => {
  const pack = getRegionPack('AE')
  const aeFloor = {
    ...floor,
    zones: [
      zone('Living', 'living', rect(0, 0, 4, 3)),
      zone('Bedroom', 'bedroom', rect(4.115, 0, 7.115, 3)),
      zone('Balcony', 'balcony', rect(0, 3.23, 3, 4.73)),
    ],
  }

  test('suite = rooms + all walls; total = suite + balcony; BUA sums floors; plot from the site', () => {
    const s = computeAreaStatement(pack, [aeFloor, aeFloor], { plotArea: 300 })
    const suite = 21 + INTERNAL + EXTERNAL
    expect(s.floors[0]!.values.suite).toBeCloseTo(suite, 4)
    expect(s.floors[0]!.values.balcony).toBeCloseTo(4.5, 4)
    expect(s.floors[0]!.values.total).toBeCloseTo(suite + 4.5, 4)
    expect(s.total.bua).toBeCloseTo(2 * suite, 4)
    expect(s.total.plot).toBe(300)
    expect(s.floors[0]!.values.plot).toBeNull()
  })
})

describe('area statement on walls classified by space detection', () => {
  test('a wall between two rooms counts as a partition in carpet area', () => {
    // A 7.5 × 5 m box split at x = 5, walls as the editor leaves them (split at the junction).
    const w = (start: [number, number], end: [number, number]) =>
      WallNode.parse({ type: 'wall', start, end, thickness: 0.1 })
    const walls = [
      w([0, 0], [5, 0]),
      w([5, 0], [7.5, 0]),
      w([7.5, 0], [7.5, 5]),
      w([7.5, 5], [5, 5]),
      w([5, 5], [0, 5]),
      w([0, 5], [0, 0]),
      w([5, 0], [5, 5]),
    ]
    const { wallUpdates } = detectSpacesForLevel('level_x', walls)
    const classified = walls.map((wall) => {
      const update = wallUpdates.find((u) => u.wallId === wall.id)!
      return WallNode.parse({ ...wall, frontSide: update.frontSide, backSide: update.backSide })
    })
    const s = computeAreaStatement(getRegionPack('IN'), [
      { levelId: 'level_x', name: 'Ground', zones: [], walls: classified },
    ])
    // Only the middle wall is a partition: 5 m × 0.1 m.
    expect(s.total.carpet).toBeCloseTo(0.5, 6)
  })
})

describe('area statement per flat (P1-D04)', () => {
  // Flat A: rooms A1 (x 0–1.95) and A2 (x 2.05–4), split by a 0.1 m partition at x = 2.
  // Flat B: room B (x 4.2–7.2). A 0.2 m party wall at x = 4.1 separates the flats.
  // An external 0.2 m wall runs along flat A's bottom edge. All rooms are 3 m deep.
  const r = (name: string, x0: number, x1: number) =>
    ZoneNode.parse({ type: 'zone', name, roomType: 'bedroom', polygon: rect(x0, 0, x1, 3) })
  const flat = (name: string, x0: number, x1: number) =>
    ZoneNode.parse({ type: 'zone', name, zoneKind: 'flat', polygon: rect(x0, -0.2, x1, 3.2) })
  const W = (start: [number, number], end: [number, number], thickness: number, outside = false) =>
    WallNode.parse({
      type: 'wall',
      start,
      end,
      thickness,
      frontSide: outside ? 'interior' : 'unknown',
      backSide: outside ? 'exterior' : 'unknown',
    })
  const floorWithFlats = {
    levelId: 'level_0',
    name: 'Ground',
    zones: [
      r('A1', 0, 1.95),
      r('A2', 2.05, 4),
      r('B', 4.2, 7.2),
      flat('Flat A', -0.2, 4.1),
      flat('Flat B', 4.1, 7.4),
    ],
    walls: [
      W([0, -0.1], [4, -0.1], 0.2, true), // external, flat A only: 0.8 m²
      W([2, 0], [2, 3], 0.1), // partition inside flat A: 0.3 m²
      W([4.1, 0], [4.1, 3], 0.2), // party wall: 0.6 m², half to each flat
    ],
  }

  test('each flat gets its rooms, its own walls, and half of a wall it shares', () => {
    const s = computeAreaStatement(getRegionPack('IN'), [floorWithFlats])
    const [a, b] = s.floors[0]!.flats
    expect(a!.name).toBe('Flat A')
    expect(a!.values.carpet).toBeCloseTo(11.7 + 0.3 + 0.3, 6)
    expect(a!.values['built-up']).toBeCloseTo(11.7 + 0.8 + 0.3 + 0.3, 6)
    expect(b!.name).toBe('Flat B')
    expect(b!.values.carpet).toBeCloseTo(9 + 0.3, 6)
    expect(b!.values['built-up']).toBeCloseTo(9 + 0.3, 6)
  })

  test('flats add up to the floor, and a flat outline is never counted as a room', () => {
    const s = computeAreaStatement(getRegionPack('IN'), [floorWithFlats])
    const f = s.floors[0]!
    expect(f.values.carpet).toBeCloseTo(20.7 + 0.3 + 0.6, 6)
    expect(f.values.carpet).toBeCloseTo(
      (f.flats[0]!.values.carpet ?? 0) + (f.flats[1]!.values.carpet ?? 0),
      6,
    )
  })

  test('a floor without flat outlines has no flat rows', () => {
    expect(computeAreaStatement(getRegionPack('IN'), [floor]).floors[0]!.flats).toEqual([])
  })
})

describe('which flat a room belongs to (review fixes)', () => {
  const pack = getRegionPack('IN')
  const flatOf = (s: ReturnType<typeof computeAreaStatement>) =>
    s.floors[0]!.flats.map((f) => [f.name, Number((f.values.carpet ?? 0).toFixed(4))])

  test('an L-shaped room goes to the flat it sits in, even when its centre falls in the notch', () => {
    const lShape: Array<[number, number]> = [
      [0, 0],
      [6, 0],
      [6, 2],
      [2, 2],
      [2, 6],
      [0, 6],
    ]
    const zones = [
      ZoneNode.parse({ type: 'zone', name: 'L', roomType: 'hall', polygon: lShape }),
      zone('B room', 'bedroom', rect(2.1, 2.1, 7, 7)),
      ZoneNode.parse({ type: 'zone', name: 'Flat A', zoneKind: 'flat', polygon: lShape }),
      ZoneNode.parse({
        type: 'zone',
        name: 'Flat B',
        zoneKind: 'flat',
        polygon: rect(2, 2, 7.1, 7.1),
      }),
    ]
    const s = computeAreaStatement(pack, [{ levelId: 'l', name: 'G', zones, walls: [] }])
    expect(flatOf(s)).toEqual([
      ['Flat A', 20],
      ['Flat B', Number((4.9 * 4.9).toFixed(4))],
    ])
  })

  test('a room under two overlapping outlines counts once, in the flat covering more of it', () => {
    const zones = [
      zone('R', 'bedroom', rect(0, 0, 4, 3)),
      ZoneNode.parse({
        type: 'zone',
        name: 'Flat A',
        zoneKind: 'flat',
        polygon: rect(-1, -1, 5, 4),
      }),
      ZoneNode.parse({
        type: 'zone',
        name: 'Flat B',
        zoneKind: 'flat',
        polygon: rect(1, -1, 7, 4),
      }),
    ]
    const s = computeAreaStatement(pack, [{ levelId: 'l', name: 'G', zones, walls: [] }])
    expect(flatOf(s)).toEqual([
      ['Flat A', 12],
      ['Flat B', 0],
    ])
  })
})

describe('a flat across two floors (duplex)', () => {
  const pack = getRegionPack('IN')
  const flatZone = (name: string) =>
    ZoneNode.parse({ type: 'zone', name, zoneKind: 'flat', polygon: rect(-1, -1, 10, 10) })
  const level = (levelId: string, roomArea: [number, number], flatName: string) => ({
    levelId,
    name: levelId,
    zones: [zone('r', 'bedroom', rect(0, 0, roomArea[0], roomArea[1])), flatZone(flatName)],
    walls: [],
  })

  test('outlines with the same name on different floors add up to one flat', () => {
    const s = computeAreaStatement(
      pack,
      [level('Ground', [4, 3], 'Flat 1'), level('First', [5, 3], 'Flat 1')],
      {
        loadingPercent: 20,
      },
    )
    expect(s.flats).toHaveLength(1)
    expect(s.flats[0]!.name).toBe('Flat 1')
    expect(s.flats[0]!.floors).toEqual(['Ground', 'First'])
    expect(s.flats[0]!.values.carpet).toBeCloseTo(12 + 15, 6)
    expect(s.flats[0]!.values['super-built-up']).toBeCloseTo((12 + 15) * 1.2, 6)
    // the per-floor rows are still there
    expect(s.floors.map((f) => f.flats[0]!.values.carpet)).toEqual([12, 15])
  })

  test('different names stay separate; names match ignoring case and spaces', () => {
    const s = computeAreaStatement(pack, [
      level('Ground', [4, 3], 'Flat 1'),
      level('First', [5, 3], ' flat 1 '),
      level('Second', [2, 2], 'Flat 2'),
    ])
    expect(s.flats.map((f) => [f.name, f.values.carpet])).toEqual([
      ['Flat 1', 27],
      ['Flat 2', 4],
    ])
  })
})
