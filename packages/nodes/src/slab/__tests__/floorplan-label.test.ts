import { describe, expect, test } from 'bun:test'
import {
  type AnyNode,
  type FloorplanGeometry,
  type GeometryContext,
  LevelNode,
  SlabNode,
  ZoneNode,
} from '@pascal-app/core'
import { buildSlabFloorplan } from '../floorplan'

const square: Array<[number, number]> = [
  [0, 0],
  [4, 0],
  [4, 3],
  [0, 3],
]
const texts = (g: FloorplanGeometry | null) =>
  g?.kind === 'group' ? g.children.filter((c) => c.kind === 'text') : []

function ctxFor(slab: SlabNode, others: AnyNode[]): GeometryContext {
  const level = LevelNode.parse({ type: 'level', children: [slab.id, ...others.map((n) => n.id)] })
  const byId = new Map<string, AnyNode>([slab, ...others, level].map((n) => [n.id, n]))
  return {
    resolve: (id) => byId.get(id) as never,
    children: [],
    siblings: [],
    parent: level,
  } as unknown as GeometryContext
}

describe('slab room label (P1-D01)', () => {
  const slab = SlabNode.parse({ type: 'slab', name: 'Room 1 Slab', polygon: square })

  test('a floor with no room on it still shows its name and area', () => {
    expect(texts(buildSlabFloorplan(slab, ctxFor(slab, [])))).toHaveLength(2)
  })

  test('a floor under a room leaves the label to the room', () => {
    const room = ZoneNode.parse({
      type: 'zone',
      name: 'Room 1',
      polygon: [
        [0.1, 0.1],
        [3.9, 0.1],
        [3.9, 2.9],
        [0.1, 2.9],
      ],
    })
    expect(texts(buildSlabFloorplan(slab, ctxFor(slab, [room])))).toHaveLength(0)
  })
})
