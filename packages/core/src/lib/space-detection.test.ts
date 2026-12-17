import { describe, expect, test } from 'bun:test'
import { SlabNode } from '../schema/nodes/slab'
import { WallNode } from '../schema/nodes/wall'
import { ZoneNode } from '../schema/nodes/zone'
import { applyRoomType, getRegionPack, markAsFlat } from './regions'
import { polygonArea } from './regions/rooms'
import {
  detectSpacesForLevel,
  planAutoSlabsForLevel,
  planAutoZonesForLevel,
} from './space-detection'

const wall = (start: [number, number], end: [number, number], thickness = 0.2) =>
  WallNode.parse({ type: 'wall', start, end, thickness })
// Centreline box: x 0..w, y 0..h
const box = (w: number, h: number, t: (i: number) => number = () => 0.2) => [
  wall([0, 0], [w, 0], t(0)),
  wall([w, 0], [w, h], t(1)),
  wall([w, h], [0, h], t(2)),
  wall([0, h], [0, 0], t(3)),
]
const rooms = (walls: WallNode[]) => detectSpacesForLevel('level_x', walls).roomPolygons

describe('auto slabs (unchanged behaviour)', () => {
  test('a closed box makes one slab on the wall centrelines; it follows the walls and goes when they do', () => {
    const first = planAutoSlabsForLevel(rooms(box(4, 3)), [])
    expect(first.create).toHaveLength(1)
    expect(first.create[0]!.name).toBe('Room 1 Slab')
    expect(polygonArea(first.create[0]!.polygon)).toBeCloseTo(12, 6)
    const slab = SlabNode.parse(first.create[0])
    const moved = planAutoSlabsForLevel(rooms(box(4.5, 3)), [slab])
    expect(moved.create).toHaveLength(0)
    expect(moved.update.map((u) => u.id)).toEqual([slab.id])
    expect(planAutoSlabsForLevel([], [slab]).delete).toEqual([slab.id])
  })
})

describe('auto rooms from closed walls (P1-D01)', () => {
  test('a closed box makes one room zone, measured to the inside faces of its walls', () => {
    const walls = box(4, 3)
    const plan = planAutoZonesForLevel(rooms(walls), [], walls)
    expect(plan.create).toHaveLength(1)
    const zone = plan.create[0]!
    expect(zone.name).toBe('Room 1')
    expect(zone.autoFromWalls).toBe(true)
    expect(polygonArea(zone.polygon)).toBeCloseTo(3.8 * 2.8, 6)
  })

  test('each side is pulled in by half of its own wall thickness', () => {
    const walls = box(4, 3, (i) => (i === 0 ? 0.23 : 0.115))
    const zone = planAutoZonesForLevel(rooms(walls), [], walls).create[0]!
    expect(polygonArea(zone.polygon)).toBeCloseTo((4 - 0.115) * (3 - 0.115 - 0.0575), 6)
  })

  test('when the walls move, the room keeps its name and type and only its shape changes', () => {
    const walls = box(4, 3)
    const created = ZoneNode.parse(planAutoZonesForLevel(rooms(walls), [], walls).create[0])
    const typed = ZoneNode.parse({
      ...created,
      ...applyRoomType(getRegionPack('IN'), 'bedroom', created),
    })
    expect(typed.name).toBe('Bedroom')
    const wider = box(4.5, 3)
    const plan = planAutoZonesForLevel(rooms(wider), [typed], wider)
    expect(plan.create).toHaveLength(0)
    expect(plan.update).toHaveLength(1)
    expect(plan.update[0]!.id).toBe(typed.id)
    expect(Object.keys(plan.update[0]!.data)).toEqual(['polygon'])
    expect(polygonArea(plan.update[0]!.data.polygon!)).toBeCloseTo(4.3 * 2.8, 6)
  })

  test('when the walls stop closing the room, the auto room goes; a hand-drawn zone stays', () => {
    const walls = box(4, 3)
    const auto = ZoneNode.parse(planAutoZonesForLevel(rooms(walls), [], walls).create[0])
    const manual = ZoneNode.parse({ type: 'zone', name: 'Garden', polygon: auto.polygon })
    expect(planAutoZonesForLevel([], [auto, manual], []).delete).toEqual([auto.id])
  })

  test('no auto room where someone already drew a zone over that room', () => {
    const walls = box(4, 3)
    const manual = ZoneNode.parse({
      type: 'zone',
      name: 'Living',
      polygon: [
        [0.5, 0.5],
        [3.5, 0.5],
        [3.5, 2.5],
        [0.5, 2.5],
      ],
    })
    expect(planAutoZonesForLevel(rooms(walls), [manual], walls).create).toHaveLength(0)
  })

  test('a flat outline drawn around rooms does not stop them being detected', () => {
    const walls = box(4, 3)
    const flatOutline = ZoneNode.parse({
      type: 'zone',
      name: 'Flat 1',
      zoneKind: 'flat',
      polygon: [
        [-1, -1],
        [5, -1],
        [5, 4],
        [-1, 4],
      ],
    })
    expect(planAutoZonesForLevel(rooms(walls), [flatOutline], walls).create).toHaveLength(1)
  })

  test('a detected room marked as a flat stops following the walls, and the room comes back', () => {
    const walls = box(4, 3)
    const auto = ZoneNode.parse(planAutoZonesForLevel(rooms(walls), [], walls).create[0])
    const flat = ZoneNode.parse({
      ...auto,
      ...markAsFlat(auto, 0),
      polygon: [
        [-1, -1],
        [9, -1],
        [9, 4],
        [-1, 4],
      ],
    })
    expect(flat.autoFromWalls).toBe(false)
    const plan = planAutoZonesForLevel(rooms(walls), [flat], walls)
    expect(plan.update).toEqual([])
    expect(plan.delete).toEqual([])
    expect(plan.create).toHaveLength(1)
  })

  test('two rooms side by side get Room 1 and Room 2', () => {
    const walls = [...box(4, 3), wall([4, 0], [7, 0]), wall([7, 0], [7, 3]), wall([7, 3], [4, 3])]
    const names = planAutoZonesForLevel(rooms(walls), [], walls)
      .create.map((z) => z.name)
      .sort()
    expect(names).toEqual(['Room 1', 'Room 2'])
  })
})

test('picking a room type renames an auto room (P1-D02 with P1-D01)', () => {
  expect(applyRoomType(getRegionPack('IN'), 'kitchen', { name: 'Room 3' })?.name).toBe('Kitchen')
})
