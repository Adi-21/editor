/**
 * Where a zone's label goes (P1-D03). Plan metres throughout, so the result
 * doesn't change with zoom. A label is a name line plus an optional
 * "L × W · area" line; it is placed at the first candidate point where the
 * whole block sits inside its own room and clear of the labels it must avoid,
 * dropping the size line before giving up. Rooms tile a plan, so keeping each
 * label inside its own room is what stops labels overlapping.
 */

type Ring = ReadonlyArray<readonly [number, number]>
export type LabelBox = { x0: number; y0: number; x1: number; y1: number }
export type ZoneLabelLayout = { x: number; y: number; showSize: boolean; box: LabelBox }

export const ZONE_LABEL_FONT_SIZE = 0.2
export const ZONE_SIZE_FONT_SIZE = 0.15
const LINE_HEIGHT = 1.2
// ponytail: average system-ui glyph width as a share of font size; measure real text if labels clip
const CHAR_WIDTH = 0.58
const GRID = 8

/** Vertical offsets of the two lines from the label's anchor. */
export function labelLineOffsets(showSize: boolean): { name: number; size: number } {
  if (!showSize) return { name: 0, size: 0 }
  const half = (LINE_HEIGHT * (ZONE_LABEL_FONT_SIZE + ZONE_SIZE_FONT_SIZE)) / 2
  return {
    name: -half + (LINE_HEIGHT * ZONE_LABEL_FONT_SIZE) / 2,
    size: half - (LINE_HEIGHT * ZONE_SIZE_FONT_SIZE) / 2,
  }
}

function labelBox(x: number, y: number, name: string, size: string | null): LabelBox {
  const w = Math.max(
    name.length * CHAR_WIDTH * ZONE_LABEL_FONT_SIZE,
    size ? size.length * CHAR_WIDTH * ZONE_SIZE_FONT_SIZE : 0,
  )
  const h = LINE_HEIGHT * (ZONE_LABEL_FONT_SIZE + (size ? ZONE_SIZE_FONT_SIZE : 0))
  return { x0: x - w / 2, x1: x + w / 2, y0: y - h / 2, y1: y + h / 2 }
}

function pointInRing(x: number, y: number, ring: Ring): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]!
    const [xj, yj] = ring[j]!
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

// Inside = all four corners in the room and no room corner poking into the box (an L's notch).
function boxInRing(b: LabelBox, ring: Ring): boolean {
  const corners: Array<[number, number]> = [
    [b.x0, b.y0],
    [b.x1, b.y0],
    [b.x1, b.y1],
    [b.x0, b.y1],
  ]
  if (!corners.every(([x, y]) => pointInRing(x, y, ring))) return false
  return !ring.some(([x, y]) => x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1)
}

export function boxesOverlap(a: LabelBox, b: LabelBox): boolean {
  return a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1
}

// The centroid first, then a grid of points inside the room, nearest the centroid first.
function candidates(ring: Ring, centroid: [number, number]): Array<[number, number]> {
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  for (const [x, y] of ring) {
    minX = Math.min(minX, x)
    maxX = Math.max(maxX, x)
    minY = Math.min(minY, y)
    maxY = Math.max(maxY, y)
  }
  const grid: Array<[number, number]> = []
  for (let i = 0; i <= GRID; i++) {
    for (let j = 0; j <= GRID; j++) {
      const x = minX + ((maxX - minX) * i) / GRID
      const y = minY + ((maxY - minY) * j) / GRID
      if (pointInRing(x, y, ring)) grid.push([x, y])
    }
  }
  const [cx, cy] = centroid
  grid.sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy))
  return [centroid, ...grid]
}

export function layoutZoneLabel(
  ring: Ring,
  centroid: [number, number],
  name: string,
  size: string,
  avoid: readonly LabelBox[] = [],
): ZoneLabelLayout {
  const points = candidates(ring, centroid)
  for (const showSize of [true, false]) {
    for (const [x, y] of points) {
      const box = labelBox(x, y, name, showSize ? size : null)
      if (boxInRing(box, ring) && !avoid.some((a) => boxesOverlap(a, box))) {
        return { x, y, showSize, box }
      }
    }
  }
  // Too small for its own name: keep it where it always was.
  const [x, y] = centroid
  return { x, y, showSize: false, box: labelBox(x, y, name, null) }
}
