import { describe, expect, test } from 'bun:test'
import { boxesOverlap, layoutZoneLabel } from '../label-layout'

const rect = (x0: number, y0: number, x1: number, y1: number): Array<[number, number]> => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
]
const centre = (r: Array<[number, number]>): [number, number] => [
  (r[0]![0] + r[2]![0]) / 2,
  (r[0]![1] + r[2]![1]) / 2,
]

describe('zone label layout', () => {
  test('a roomy room keeps both lines at its centre', () => {
    const r = rect(0, 0, 4, 3)
    expect(layoutZoneLabel(r, centre(r), 'Bedroom', '13\'1" × 9\'10" · 129 sq ft')).toMatchObject({
      x: 2,
      y: 1.5,
      showSize: true,
    })
  })

  test('a narrow room drops the size line rather than spill over', () => {
    const r = rect(0, 0, 1.2, 0.3)
    const l = layoutZoneLabel(r, centre(r), 'WC', '3\'11" × 1\'0" · 4 sq ft')
    expect(l.showSize).toBe(false)
  })

  test('an L-shaped room puts its label inside the L, not in the notch', () => {
    const L: Array<[number, number]> = [
      [0, 0],
      [6, 0],
      [6, 2],
      [2, 2],
      [2, 6],
      [0, 6],
    ]
    const l = layoutZoneLabel(L, [2.33, 2.33], 'Hall', '6 × 6 · 20 m²')
    expect(l.x > 2 && l.y > 2).toBe(false)
  })

  test('a label moves off one it must avoid', () => {
    const r = rect(0, 0, 4, 3)
    const first = layoutZoneLabel(r, centre(r), 'Living', '4 × 3 · 12 m²')
    const second = layoutZoneLabel(r, centre(r), 'Dining', '4 × 3 · 12 m²', [first.box])
    expect(boxesOverlap(first.box, second.box)).toBe(false)
  })
})
