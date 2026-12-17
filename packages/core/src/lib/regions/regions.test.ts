import { describe, expect, test } from 'bun:test'
import { SiteNode } from '../../schema/nodes/site'
import { ZoneNode } from '../../schema/nodes/zone'
import {
  applyRoomType,
  DEFAULT_REGION_ID,
  FLAT_COLOR,
  getRegionPack,
  isRegionId,
  listRegionPacks,
  markAsFlat,
  polygonArea,
  REGION_IDS,
  ROOM_KIND_COLORS,
  resolveRegionPack,
  roomSize,
} from './index'

describe('region loader', () => {
  test('loads both packs by id', () => {
    expect(REGION_IDS).toEqual(['IN', 'AE'])
    expect(getRegionPack('IN').currency).toBe('INR')
    expect(getRegionPack('AE').currency).toBe('AED')
    expect(listRegionPacks().map((p) => p.id)).toEqual(['IN', 'AE'])
  })

  test('unknown or missing region falls back to the default pack', () => {
    expect(resolveRegionPack(undefined).id).toBe(DEFAULT_REGION_ID)
    expect(resolveRegionPack('FR').id).toBe(DEFAULT_REGION_ID)
    expect(resolveRegionPack('AE').id).toBe('AE')
    expect(isRegionId('toString')).toBe(false)
  })
})

describe('pack data', () => {
  test('every pack is internally consistent', () => {
    for (const pack of listRegionPacks()) {
      expect(pack.walls.external).toBeGreaterThan(pack.walls.internal)
      const ids = pack.roomTypes.map((r) => r.id)
      expect(new Set(ids).size).toBe(ids.length)
      for (const door of Object.values(pack.doors)) {
        expect(door.width).toBeGreaterThan(0.7)
        expect(door.height).toBeGreaterThan(2)
      }
      expect(pack.windows.headHeight).toBeGreaterThan(pack.windows.sillHeight)
      for (const s of pack.areaStatements) {
        expect((s.adds?.length ?? 0) + (s.sumOf?.length ?? 0)).toBeGreaterThan(0)
        for (const part of s.sumOf ?? []) {
          expect(pack.areaStatements.some((a) => a.id === part)).toBe(true)
        }
      }
    }
  })

  test('India values follow the reference table (metres)', () => {
    const p = getRegionPack('IN')
    expect(p.walls).toEqual({ external: 0.23, internal: 0.115 })
    expect(p.doors.main.width).toBeCloseTo(1.0668, 4) // 3'6"
    expect(p.doors.bathroom.width).toBeCloseTo(0.762, 4) // 2'6"
    expect(p.doors.main.height).toBeCloseTo(2.1336, 4) // 7'
    expect(p.starters.find((s) => s.id === 'plot-30x40')?.plot?.depth).toBeCloseTo(12.192, 3)
    expect(p.areaStatements.map((a) => a.id)).toEqual(['carpet', 'built-up', 'super-built-up'])
  })

  test('UAE values follow the reference table (metres)', () => {
    const p = getRegionPack('AE')
    expect(p.walls).toEqual({ external: 0.2, internal: 0.1 })
    expect(p.doors.bedroom.width).toBe(0.9)
    expect(p.doors.main.widthRange).toEqual([1.0, 1.2])
    expect(p.roomTypes.some((r) => r.id === 'majlis')).toBe(true)
    expect(p.culturalLayer.qiblaMarker).toBe(true)
    expect(p.language.rtl).toBe(true)
  })
})

describe('project region setting', () => {
  const base = { id: 'site_test', type: 'site' }

  test('site enum matches the pack ids', () => {
    for (const id of REGION_IDS) expect(SiteNode.parse({ ...base, region: id }).region).toBe(id)
    expect(SiteNode.safeParse({ ...base, region: 'FR' }).success).toBe(false)
  })

  test('a scene saved before F-03 still loads, with the default region', () => {
    expect(SiteNode.parse(base).region).toBe(DEFAULT_REGION_ID)
  })

  test('loading % for super built-up area is optional and never negative (P1-D04)', () => {
    expect(SiteNode.parse(base).areaLoading).toBeUndefined()
    expect(SiteNode.parse({ ...base, areaLoading: 30 }).areaLoading).toBe(30)
    expect(SiteNode.safeParse({ ...base, areaLoading: -5 }).success).toBe(false)
  })
})

describe('room types', () => {
  const FT = 0.3048

  test('picking a type sets id, name and a colour by kind', () => {
    const r = applyRoomType(getRegionPack('AE'), 'majlis')
    expect(r).toEqual({ roomType: 'majlis', name: 'Majlis', color: ROOM_KIND_COLORS.living })
    expect(applyRoomType(getRegionPack('IN'), 'majlis')).toBeNull()
    expect(applyRoomType(getRegionPack('IN'), 'toilet-attached')?.color).toBe(ROOM_KIND_COLORS.wet)
  })

  test("picking a type keeps a name someone typed, but replaces a default or the old type's name", () => {
    const pack = getRegionPack('IN')
    expect(applyRoomType(pack, 'bedroom', { name: 'Zone 3' })?.name).toBe('Bedroom')
    expect(applyRoomType(pack, 'bedroom', { name: '  ' })?.name).toBe('Bedroom')
    expect(
      applyRoomType(pack, 'bedroom', { name: 'Master bedroom', roomType: 'master-bedroom' })?.name,
    ).toBe('Bedroom')
    const kept = applyRoomType(pack, 'bedroom', { name: "Guest room (Ria's)" })
    expect(kept).toEqual({ roomType: 'bedroom', color: ROOM_KIND_COLORS.sleeping })
  })

  test('every room type has a colour', () => {
    for (const pack of listRegionPacks())
      for (const t of pack.roomTypes) expect(ROOM_KIND_COLORS[t.kind]).toBeTruthy()
  })

  test('a zone saved before P1-D02 still loads', () => {
    const z = ZoneNode.parse({ id: 'zone_test', type: 'zone', name: 'Old', polygon: [] })
    expect(z.roomType).toBeUndefined()
  })

  test('marking a zone as a flat (P1-D04): kind, a neutral colour, and a default name', () => {
    const z = ZoneNode.parse({ type: 'zone', name: 'Zone 4', polygon: [] })
    expect(z.zoneKind).toBe('room')
    const patch = markAsFlat(z, 2)
    expect(patch).toEqual({
      zoneKind: 'flat',
      roomType: undefined,
      color: FLAT_COLOR,
      autoFromWalls: false,
      name: 'Flat 3',
    })
    expect(markAsFlat({ name: 'Tower A – 1201' }, 0)).not.toHaveProperty('name')
  })

  test('size and area of a 12 x 10 ft room, rotated or not', () => {
    const ring: Array<[number, number]> = [
      [0, 0],
      [12 * FT, 0],
      [12 * FT, 10 * FT],
      [0, 10 * FT],
    ]
    expect(polygonArea(ring)).toBeCloseTo(120 * FT * FT, 6)
    const s = roomSize(ring)
    expect(s.length).toBeCloseTo(12 * FT, 6)
    expect(s.width).toBeCloseTo(10 * FT, 6)
    const c = Math.cos(0.7)
    const sn = Math.sin(0.7)
    const rotated = ring.map(([x, y]) => [x * c - y * sn, x * sn + y * c] as [number, number])
    expect(roomSize(rotated).length).toBeCloseTo(12 * FT, 6)
    expect(roomSize(rotated).width).toBeCloseTo(10 * FT, 6)
  })
})
