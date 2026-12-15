import { describe, expect, test } from 'bun:test'
import { AnyNode } from '@pascal-app/core/schema'
import { buildRoom } from './builders'
import { findTemplate, TEMPLATES } from './index'

/**
 * Every template is an entry point a new user clicks before anything else, so
 * each one's `build()` has to produce a graph the API boundary accepts. These
 * mirror `apiGraphSchema` in `apps/editor/lib/graph-schema.ts`, which runs
 * `AnyNode.safeParse` over every node, plus the structural invariants that
 * schema cannot see: a child id must resolve to a node, never hold a node.
 */

function parseNodes(nodes: Record<string, unknown>) {
  return Object.entries(nodes).map(([id, node]) => [id, AnyNode.safeParse(node)] as const)
}

describe('template registry', () => {
  test('has unique ids and findTemplate resolves each one', () => {
    const ids = TEMPLATES.map((entry) => entry.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(findTemplate(id)?.id).toBe(id)
  })

  test.each(TEMPLATES.map((entry) => [entry.id, entry] as const))(
    '%s builds a graph the API accepts',
    (_id, entry) => {
      const graph = entry.build()

      for (const [nodeId, result] of parseNodes(graph.nodes)) {
        if (!result.success) {
          throw new Error(
            `node ${nodeId} rejected: ${result.error.issues
              .map((issue) => `${issue.path.join('.')} ${issue.message}`)
              .join('; ')}`,
          )
        }
      }

      expect(graph.rootNodeIds.length).toBeGreaterThan(0)
      for (const rootId of graph.rootNodeIds) expect(graph.nodes[rootId]).toBeDefined()
    },
  )

  test.each(TEMPLATES.map((entry) => [entry.id, entry] as const))(
    '%s references children by id, never by object',
    (_id, entry) => {
      const graph = entry.build()

      for (const [nodeId, node] of Object.entries(graph.nodes)) {
        const children = (node as { children?: unknown }).children
        if (children === undefined) continue
        expect(Array.isArray(children)).toBe(true)
        for (const child of children as unknown[]) {
          expect(typeof child).toBe('string')
          expect(graph.nodes[child as string]).toBeDefined()
        }
        expect(new Set(children as string[]).size).toBe((children as string[]).length)
        expect(children).not.toContain(nodeId)
      }
    },
  )

  test.each(TEMPLATES.map((entry) => [entry.id, entry] as const))(
    '%s links every child back to its parent',
    (_id, entry) => {
      const graph = entry.build()
      const parentOf = new Map<string, string>()

      for (const [nodeId, node] of Object.entries(graph.nodes)) {
        for (const childId of ((node as { children?: string[] }).children ?? [])) {
          parentOf.set(childId, nodeId)
        }
      }

      for (const [nodeId, node] of Object.entries(graph.nodes)) {
        const parentId = (node as { parentId: string | null }).parentId
        if (graph.rootNodeIds.includes(nodeId)) {
          expect(parentId).toBeNull()
          continue
        }
        // The 3D wall system groups by parentId and skips walls without one,
        // so a child listed by its parent but not pointing back is invisible.
        expect(parentId).toBe(parentOf.get(nodeId) as string)
      }
    },
  )

  test('every node is reachable from a root', () => {
    for (const entry of TEMPLATES) {
      const graph = entry.build()
      const seen = new Set<string>()
      const queue = [...graph.rootNodeIds]
      while (queue.length > 0) {
        const id = queue.shift() as string
        if (seen.has(id)) continue
        seen.add(id)
        const children = (graph.nodes[id] as { children?: string[] } | undefined)?.children ?? []
        queue.push(...children)
      }
      expect([...seen].sort()).toEqual(Object.keys(graph.nodes).sort())
    }
  })
})

describe('buildRoom', () => {
  test('builds four walls, a slab and a ceiling on one level', () => {
    const graph = buildRoom({ width: 5, depth: 4, height: 2.7 })
    const types = Object.values(graph.nodes).map((node) => (node as { type: string }).type)

    expect(types.filter((type) => type === 'wall')).toHaveLength(4)
    expect(types.filter((type) => type === 'slab')).toHaveLength(1)
    expect(types.filter((type) => type === 'ceiling')).toHaveLength(1)
    expect(types.filter((type) => type === 'level')).toHaveLength(1)
    expect(Object.keys(graph.nodes)).toHaveLength(9)
  })

  test('walls close the rectangle at the requested size', () => {
    const graph = buildRoom({ width: 5, depth: 4 })
    const walls = Object.values(graph.nodes).filter(
      (node) => (node as { type: string }).type === 'wall',
    ) as { start: [number, number]; end: [number, number] }[]

    for (const wall of walls) {
      const next = walls.find(
        (other) => other.start[0] === wall.end[0] && other.start[1] === wall.end[1],
      )
      expect(next).toBeDefined()
    }

    const xs = walls.flatMap((wall) => [wall.start[0], wall.end[0]])
    const zs = walls.flatMap((wall) => [wall.start[1], wall.end[1]])
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(5)
    expect(Math.max(...zs) - Math.min(...zs)).toBeCloseTo(4)
  })

  test('carries the palette onto the site and omits it when absent', () => {
    const palette = ['#FFEED0', '#F4C180']
    const withPalette = buildRoom({ width: 3, depth: 3, palette })
    const site = withPalette.nodes[withPalette.rootNodeIds[0] as string] as {
      metadata: { palette?: string[] }
    }
    expect(site.metadata.palette).toEqual(palette)

    const without = buildRoom({ width: 3, depth: 3 })
    const plainSite = without.nodes[without.rootNodeIds[0] as string] as {
      metadata: { palette?: string[] }
    }
    expect(plainSite.metadata.palette).toBeUndefined()
  })
})
