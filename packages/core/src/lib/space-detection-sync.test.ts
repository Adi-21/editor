import { afterEach, describe, expect, test } from 'bun:test'
import {
  type AnyNode,
  type AnyNodeId,
  BuildingNode,
  LevelNode,
  SiteNode,
  WallNode,
  ZoneNode,
} from '../schema'
import useScene from '../store/use-scene'
import { applyRoomType, getRegionPack } from './regions'
import {
  deferSpaceDetection,
  detectSpacesForLevel,
  initSpaceDetectionSync,
  planAutoZonesForLevel,
  resolveWallSurfaceSides,
} from './space-detection'

// The scene store batches some work with requestAnimationFrame, which bun's test runner lacks.
globalThis.requestAnimationFrame ??= ((cb: FrameRequestCallback) =>
  setTimeout(() => cb(0), 0) as unknown as number) as typeof requestAnimationFrame
globalThis.cancelAnimationFrame ??= ((id: number) => clearTimeout(id)) as typeof cancelAnimationFrame

const W = (id: string, start: [number, number], end: [number, number]) =>
  WallNode.parse({ id, type: 'wall', parentId: 'level_q', start, end, thickness: 0.1 })

describe('wall sides', () => {
  test('a wall with a room on both sides is an inside wall, even if it was once marked outside', () => {
    const walls = [
      W('wall_a', [0, 0], [5, 0]),
      W('wall_b', [5, 0], [8, 0]),
      W('wall_c', [8, 0], [8, 5]),
      W('wall_d', [8, 5], [5, 5]),
      W('wall_e', [5, 5], [0, 5]),
      W('wall_f', [0, 5], [0, 0]),
    ]
    const stale = WallNode.parse({
      ...W('wall_p', [5, 0], [5, 5]),
      frontSide: 'interior',
      backSide: 'exterior',
    })
    const { roomPolygons } = detectSpacesForLevel('level_q', [...walls, stale])
    expect(resolveWallSurfaceSides(stale, roomPolygons)).toEqual({
      frontSide: 'interior',
      backSide: 'interior',
    })
  })
})

describe('splitting a room with the wall tool', () => {
  let stop: (() => void) | null = null
  afterEach(() => stop?.())

  test('detection runs once after the whole split, so the room keeps its name and type', () => {
    // Two rooms: left 0..5 (named Hall) and right 5..8.
    const walls = [
      W('wall_a', [0, 0], [5, 0]),
      W('wall_b', [5, 0], [8, 0]),
      W('wall_c', [8, 0], [8, 5]),
      W('wall_d', [8, 5], [5, 5]),
      W('wall_e', [5, 5], [0, 5]),
      W('wall_f', [0, 5], [0, 0]),
      W('wall_p', [5, 0], [5, 5]),
    ]
    const rooms = planAutoZonesForLevel(
      detectSpacesForLevel('level_q', walls).roomPolygons,
      [],
      walls,
    ).create.map((z) => ZoneNode.parse({ ...z, parentId: 'level_q' }))
    const leftRoom = rooms.find((z) => Math.max(...z.polygon.map((p) => p[0])) < 5.1)!
    const hall = ZoneNode.parse({
      ...leftRoom,
      ...applyRoomType(getRegionPack('IN'), 'hall', leftRoom),
    })
    const zones = rooms.map((z) => (z.id === leftRoom.id ? hall : z))
    const level = LevelNode.parse({
      id: 'level_q',
      type: 'level',
      children: [...walls, ...zones].map((n) => n.id),
    })
    const building = BuildingNode.parse({ type: 'building', children: [level.id] })
    const site = SiteNode.parse({ type: 'site', children: [building.id] })
    level.parentId = building.id
    building.parentId = site.id
    const all: AnyNode[] = [site, building, level, ...walls, ...zones]
    useScene
      .getState()
      .setScene(Object.fromEntries(all.map((n) => [n.id, n])) as Record<AnyNodeId, AnyNode>, [
        site.id as AnyNodeId,
      ])
    const editorStore = { getState: () => ({ spaces: {}, setSpaces: () => {} }) }
    stop = initSpaceDetectionSync(useScene, editorStore)
    useScene.getState().updateNodes([{ id: 'wall_a' as AnyNodeId, data: { thickness: 0.1 } }])

    // The wall tool's steps for a new wall at x = 2.5, as separate store writes.
    deferSpaceDetection(() => {
      const s = () => useScene.getState()
      s().createNodes([
        { node: W('wall_e1', [5, 5], [2.5, 5]), parentId: 'level_q' as AnyNodeId },
        { node: W('wall_e2', [2.5, 5], [0, 5]), parentId: 'level_q' as AnyNodeId },
      ])
      s().deleteNode('wall_e' as AnyNodeId)
      s().createNodes([
        { node: W('wall_a1', [0, 0], [2.5, 0]), parentId: 'level_q' as AnyNodeId },
        { node: W('wall_a2', [2.5, 0], [5, 0]), parentId: 'level_q' as AnyNodeId },
      ])
      s().deleteNode('wall_a' as AnyNodeId)
      s().createNode(W('wall_n', [2.5, 0], [2.5, 5]), 'level_q' as AnyNodeId)
    })

    const nodes = Object.values(useScene.getState().nodes)
    const zoneNames = nodes
      .filter((n) => n.type === 'zone')
      .map((n) => n.name)
      .sort()
    expect(zoneNames).toContain('Hall / Living')
    expect(nodes.filter((n) => n.type === 'zone')).toHaveLength(3)
    const partition = useScene.getState().nodes['wall_p' as AnyNodeId] as WallNode
    expect([partition.frontSide, partition.backSide]).toEqual(['interior', 'interior'])
  })
})
