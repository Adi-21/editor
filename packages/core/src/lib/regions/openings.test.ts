import { describe, expect, test } from 'bun:test'
import { WallNode } from '../../schema/nodes/wall'
import { ZoneNode } from '../../schema/nodes/zone'
import { getRegionPack } from './index'
import { doorPresetForWall, windowPreset, windowPresetForWall } from './openings'

const FT = 0.3048
// A 4 m wall along x at y = 0, 0.115 thick. Bedroom above it (y > 0), and either a toilet or
// another room below it, so the wall is a partition between them.
const partition = WallNode.parse({
  type: 'wall',
  start: [0, 0],
  end: [4, 0],
  thickness: 0.115,
  frontSide: 'interior',
  backSide: 'interior',
})
const room = (roomType: string | undefined, y0: number, y1: number) =>
  ZoneNode.parse({
    type: 'zone',
    name: 'r',
    roomType,
    polygon: [
      [0, y0],
      [4, y0],
      [4, y1],
      [0, y1],
    ],
  })
const bedroom = room('bedroom', 0.06, 3)

describe('door preset for a wall (P1-C01)', () => {
  const pack = getRegionPack('IN')

  test('a wall facing outside gets the main door', () => {
    const outer = WallNode.parse({ ...partition, backSide: 'exterior' })
    expect(doorPresetForWall(pack, outer, [bedroom])).toEqual(pack.doors.main)
    expect(doorPresetForWall(pack, outer, [bedroom]).width).toBeCloseTo(3.5 * FT, 6)
  })

  test('a wall with a wet room on either side gets the bathroom door', () => {
    const toilet = room('toilet-attached', -2, -0.06)
    expect(doorPresetForWall(pack, partition, [bedroom, toilet])).toEqual(pack.doors.bathroom)
  })

  test('any other inside wall gets the internal (bedroom) door', () => {
    expect(doorPresetForWall(pack, partition, [bedroom, room('hall', -3, -0.06)])).toEqual(
      pack.doors.bedroom,
    )
    expect(doorPresetForWall(pack, partition, [])).toEqual(pack.doors.bedroom)
  })

  test('only the rooms at the door position count, not the whole wall', () => {
    const toiletAtEnd = ZoneNode.parse({
      type: 'zone',
      name: 't',
      roomType: 'toilet-common',
      polygon: [
        [3, -2],
        [4, -2],
        [4, -0.06],
        [3, -0.06],
      ],
    })
    expect(doorPresetForWall(pack, partition, [bedroom, toiletAtEnd], 1)).toEqual(
      pack.doors.bedroom,
    )
    expect(doorPresetForWall(pack, partition, [bedroom, toiletAtEnd], 3.5)).toEqual(
      pack.doors.bathroom,
    )
  })

  test('UAE sizes come from the UAE pack', () => {
    const outer = WallNode.parse({ ...partition, frontSide: 'exterior' })
    expect(doorPresetForWall(getRegionPack('AE'), outer, []).width).toBe(1.0)
  })
})

describe('window preset for a spot on a wall (P1-C01: width, ventilators)', () => {
  const india = getRegionPack('IN')

  test('a normal window takes the region width: 4 ft in India, 1.2 m in the UAE', () => {
    expect(windowPreset(india).width).toBeCloseTo(4 * FT, 6)
    expect(windowPreset(getRegionPack('AE')).width).toBeCloseTo(1.2, 6)
  })

  test('in India, a window beside a toilet is a ventilator: 2 ft × 1.5 ft, top at the 7 ft line', () => {
    const toilet = room('toilet-common', -2, -0.06)
    const v = windowPresetForWall(india, partition, [bedroom, toilet])
    expect(v.width).toBeCloseTo(2 * FT, 6)
    expect(v.height).toBeCloseTo(1.5 * FT, 6)
    expect(v.centerY + v.height / 2).toBeCloseTo(7 * FT, 6)
  })

  test('beside a bedroom only, it stays a normal window', () => {
    expect(windowPresetForWall(india, partition, [bedroom])).toEqual(windowPreset(india))
  })

  test('the UAE pack has no ventilators, so a window beside a toilet stays normal', () => {
    const ae = getRegionPack('AE')
    const toilet = room('powder-room', -2, -0.06)
    expect(windowPresetForWall(ae, partition, [bedroom, toilet])).toEqual(windowPreset(ae))
  })

  test('only the room at the window position counts', () => {
    const toiletAtEnd = ZoneNode.parse({
      type: 'zone',
      name: 't',
      roomType: 'toilet-common',
      polygon: [
        [3, -2],
        [4, -2],
        [4, -0.06],
        [3, -0.06],
      ],
    })
    expect(windowPresetForWall(india, partition, [bedroom, toiletAtEnd], 1).width).toBeCloseTo(
      4 * FT,
      6,
    )
    expect(windowPresetForWall(india, partition, [bedroom, toiletAtEnd], 3.5).width).toBeCloseTo(
      2 * FT,
      6,
    )
  })
})

describe('window preset (P1-C01)', () => {
  test('height and centre come from the region sill and head heights', () => {
    const ae = windowPreset(getRegionPack('AE'))
    expect(ae.height).toBeCloseTo(1.2, 6)
    expect(ae.centerY).toBeCloseTo(1.5, 6)
    const india = windowPreset(getRegionPack('IN'))
    expect(india.height).toBeCloseTo(4 * FT, 6)
    expect(india.centerY).toBeCloseTo(5 * FT, 6)
  })
})
