import { describe, expect, test } from 'bun:test'
import {
  type AnyNode,
  type AnyNodeId,
  BuildingNode,
  getRegionPack,
  LevelNode,
  SiteNode,
  useScene,
  WallNode,
  ZoneNode,
} from '@pascal-app/core'
import { regionDoorSize, regionWindowSize } from '../region-openings'

// site → building → level_a, with the given walls and zones on level_a
function sceneWith(region: 'IN' | 'AE', ...nodes: AnyNode[]) {
  const level = LevelNode.parse({ id: 'level_a', type: 'level', children: nodes.map((n) => n.id) })
  const building = BuildingNode.parse({ type: 'building', children: [level.id] })
  const site = SiteNode.parse({ type: 'site', region, children: [building.id] })
  level.parentId = building.id
  building.parentId = site.id
  const all = [site, building, level, ...nodes]
  useScene
    .getState()
    .setScene(Object.fromEntries(all.map((n) => [n.id, n])) as Record<AnyNodeId, AnyNode>, [
      site.id as AnyNodeId,
    ])
}

const wall = WallNode.parse({
  type: 'wall',
  parentId: 'level_a',
  start: [0, 0],
  end: [4, 0],
  thickness: 0.115,
  frontSide: 'interior',
  backSide: 'interior',
})
const toilet = ZoneNode.parse({
  type: 'zone',
  name: 'WC',
  roomType: 'toilet-common',
  parentId: 'level_a',
  polygon: [
    [0, -2],
    [4, -2],
    [4, -0.06],
    [0, -0.06],
  ],
})

describe('door and window tools read the project region (P1-C01)', () => {
  test('door size follows the region and the rooms on this level', () => {
    sceneWith('IN', wall, toilet)
    expect(regionDoorSize(wall, 2)).toEqual({
      width: getRegionPack('IN').doors.bathroom.width,
      height: getRegionPack('IN').doors.bathroom.height,
    })
    const otherLevelWall = WallNode.parse({ ...wall, id: undefined, parentId: 'level_b' })
    expect(regionDoorSize(otherLevelWall, 2).width).toBe(getRegionPack('IN').doors.bedroom.width)
  })

  test('a window beside a toilet on this level is a ventilator in India', () => {
    sceneWith('IN', wall, toilet)
    const v = regionWindowSize(wall, 2)
    expect(v.width).toBeCloseTo(0.6096, 6)
    expect(v.centerY + v.height / 2).toBeCloseTo(7 * 0.3048, 6)
  })

  test('switching the project to the UAE switches the sizes', () => {
    sceneWith('AE', WallNode.parse({ ...wall, backSide: 'exterior' }))
    expect(regionDoorSize(WallNode.parse({ ...wall, backSide: 'exterior' }), 2).width).toBe(1.0)
    expect(regionWindowSize(wall, 2).centerY).toBeCloseTo(1.5, 6)
  })
})
