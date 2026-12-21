import { describe, expect, test } from 'bun:test'
import { type FloorplanGeometry, PLAN_SYMBOLS } from '@pascal-app/core'
import { planSymbolDetails } from './plan-symbols'

// Every x/y a primitive reaches (ellipse paths: their arc end points ± radii)
function extents(g: FloorplanGeometry): Array<[number, number]> {
  switch (g.kind) {
    case 'rect':
      return [
        [g.x, g.y],
        [g.x + g.width, g.y + g.height],
      ]
    case 'line':
      return [
        [g.x1, g.y1],
        [g.x2, g.y2],
      ]
    case 'circle':
      return [
        [g.cx - g.r, g.cy - g.r],
        [g.cx + g.r, g.cy + g.r],
      ]
    case 'path': {
      const [, x1, cy, , rx, ry, , , , x2] = g.d.split(' ').map(Number)
      const cx = (x1! + x2!) / 2
      return [
        [cx - rx!, cy! - ry!],
        [cx + rx!, cy! + ry!],
      ]
    }
    default:
      throw new Error(`unexpected ${g.kind}`)
  }
}

describe('plan symbols (P1-G01)', () => {
  for (const symbol of PLAN_SYMBOLS) {
    test(`${symbol} stays inside its footprint at any size`, () => {
      for (const [w, d] of [
        [2, 1],
        [0.4, 0.7],
        [1.6, 2.1],
        [3, 0.5],
      ] as const) {
        for (const [x, y] of planSymbolDetails(symbol, w, d, {}).flatMap(extents)) {
          expect(Math.abs(x)).toBeLessThanOrEqual(w / 2 + 1e-9)
          expect(Math.abs(y)).toBeLessThanOrEqual(d / 2 + 1e-9)
        }
      }
    })
  }

  test('beds get one pillow per sleeper, at the back', () => {
    const pillows = (s: 'bed-single' | 'bed-double') =>
      planSymbolDetails(s, 1.5, 2, {}).filter((g) => g.kind === 'rect')
    expect(pillows('bed-single')).toHaveLength(1)
    expect(pillows('bed-double')).toHaveLength(2)
    for (const p of pillows('bed-double')) expect(p.kind === 'rect' && p.y < 0).toBe(true)
  })

  test('a longer sofa gets more seats', () => {
    const seams = (w: number) => planSymbolDetails('sofa', w, 0.9, {}).length
    expect(seams(3)).toBeGreaterThan(seams(1.6))
  })
})
