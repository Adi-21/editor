import type { Item, Opening, Room, Wall } from '../house/layout'

/**
 * The three homes of the tower, taken room by room from the dimensioned unit plans.
 * Metres; x runs along the outside wall and z runs from it back to the corridor. Every
 * room is given by the centre lines of its walls, so a room's clear size is its
 * rectangle less one wall.
 */
const WALL = 0.15

type Side = 'n' | 's' | 'e' | 'w'
type Space = {
  id: string
  name: string
  rect: [number, number, number, number]
  /** Open to the air behind a rail. */
  balcony?: boolean
  /** Too small to carry its name on the plan. */
  quiet?: boolean
}
/** A door or window in one side of a room. Doors swing into the room they are given on. */
type Cut = {
  room: string
  side: Side
  kind: Opening['kind']
  w: number
  /** From the room's west or north corner. Left out, the opening sits in the middle. */
  at?: number
  sill?: number
}
type Plan = {
  beds: string
  /** Carpet area in square metres, as the unit plan states it. */
  carpet: number
  spaces: Space[]
  /** Rooms that run into each other with no wall between. */
  open: [string, string][]
  cuts: Cut[]
  items: Item[]
  /** Four lamps: [x, height, z]. */
  lamps: [number, number, number][]
  /** The route the walk follows, a closed loop. */
  walk: [number, number][]
}
export type Unit = Plan & { w: number; d: number; walls: Wall[]; rooms: Room[] }

/** A room's clear size between its walls: along x, then along z. */
export const clear = ([x0, z0, x1, z1]: [number, number, number, number]): [number, number] => [
  x1 - x0 - WALL,
  z1 - z0 - WALL,
]

const SWING: Record<Side, 1 | -1> = { n: 1, s: -1, w: -1, e: 1 }

/** The run of one side of a room: whether it runs east-west, where it lies, and its start. */
function sideOf([x0, z0, x1, z1]: Space['rect'], side: Side) {
  if (side === 'n') return { across: true, at: z0, from: x0, to: x1 }
  if (side === 's') return { across: true, at: z1, from: x0, to: x1 }
  if (side === 'w') return { across: false, at: x0, from: z0, to: z1 }
  return { across: false, at: x1, from: z0, to: z1 }
}

/**
 * Stands a wall on every room edge. An edge two rooms share is a partition, an edge with
 * one room is an outside wall, and a balcony's free edges are its rail.
 */
function wallsOf(plan: Plan): Wall[] {
  const lines = new Map<
    string,
    { across: boolean; at: number; edges: { from: number; to: number; space: Space }[] }
  >()
  for (const space of plan.spaces) {
    for (const side of ['n', 's', 'e', 'w'] as const) {
      const { across, at, from, to } = sideOf(space.rect, side)
      const key = `${across}:${at.toFixed(2)}`
      const line = lines.get(key) ?? { across, at, edges: [] }
      line.edges.push({ from, to, space })
      lines.set(key, line)
    }
  }
  const joined = (a: Space, b: Space) =>
    plan.open.some(([p, q]) => (p === a.id && q === b.id) || (p === b.id && q === a.id))

  type Run = { across: boolean; at: number; from: number; to: number; kind: string; wall: Wall }
  const runs: Run[] = []
  for (const { across, at, edges } of lines.values()) {
    const stops = [...new Set(edges.flatMap((edge) => [edge.from, edge.to]))].sort((p, q) => p - q)
    let run: Run | null = null
    for (let i = 0; i + 1 < stops.length; i++) {
      const from = stops[i]!
      const to = stops[i + 1]!
      const beside = edges
        .filter((edge) => edge.from <= from + 0.001 && edge.to >= to - 0.001)
        .map((edge) => edge.space)
      const kind =
        beside.length === 0 || (beside.length === 2 && joined(beside[0]!, beside[1]!))
          ? null
          : beside.every((space) => space.balcony)
            ? 'rail'
            : beside.length === 2 && !beside.some((space) => space.balcony)
              ? 'inner'
              : 'outer'
      if (kind && run && run.kind === kind && Math.abs(run.to - from) < 0.001) {
        run.to = to
        run.wall.b = across ? [to, at] : [at, to]
        continue
      }
      run = null
      if (!kind) continue
      const wall: Wall = {
        a: across ? [from, at] : [at, from],
        b: across ? [to, at] : [at, to],
        t: kind === 'inner' ? 0.12 : kind === 'rail' ? 0.1 : 0.2,
        ...(kind === 'rail' ? { h: 1.05 } : {}),
      }
      run = { across, at, from, to, kind, wall }
      runs.push(run)
    }
  }

  for (const cut of plan.cuts) {
    const space = plan.spaces.find((each) => each.id === cut.room)!
    const side = sideOf(space.rect, cut.side)
    const start = side.from + (cut.at ?? (side.to - side.from - cut.w) / 2)
    const run = runs.find(
      (each) =>
        each.across === side.across &&
        Math.abs(each.at - side.at) < 0.001 &&
        each.from <= start + 0.001 &&
        each.to >= start + cut.w - 0.001,
    )
    if (!run) throw new Error(`No wall for the ${cut.kind} in ${cut.room}`)
    run.wall.open = [
      ...(run.wall.open ?? []),
      {
        at: start - run.from,
        w: cut.w,
        kind: cut.kind,
        ...(cut.sill ? { sill: cut.sill } : {}),
        ...(cut.kind === 'door' ? { swing: SWING[cut.side] } : {}),
      },
    ]
  }
  return runs.map((run) => run.wall)
}

function unit(plan: Plan): Unit {
  return {
    ...plan,
    w: Math.max(...plan.spaces.map((space) => space.rect[2])),
    d: Math.max(...plan.spaces.map((space) => space.rect[3])),
    walls: wallsOf(plan),
    rooms: plan.spaces
      .filter((space) => !space.quiet)
      .map(({ name, rect }) => ({
        name,
        area: `${(clear(rect)[0] * clear(rect)[1]).toFixed(1)} m²`,
        at: [(rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2],
      })),
  }
}

export const UNITS = {
  one: unit({
    beds: '1 bed',
    carpet: 37.18,
    spaces: [
      { id: 'living', name: 'Living', rect: [0, 0, 2.89, 4.9] },
      { id: 'kitchen', name: 'Kitchen', rect: [2.89, 0, 4.84, 2.51] },
      { id: 'bed', name: 'Bedroom', rect: [4.84, 0, 7.73, 3.55] },
      { id: 'passage', name: 'Passage', rect: [2.89, 2.51, 4.84, 3.55], quiet: true },
      { id: 'wc', name: 'WC', rect: [2.89, 3.55, 4.84, 4.9] },
      { id: 'bath', name: 'Bath', rect: [4.84, 3.55, 6.79, 4.9] },
      { id: 'foyer', name: 'Foyer', rect: [0, 4.9, 1.14, 6.55], quiet: true },
    ],
    open: [
      ['living', 'passage'],
      ['living', 'foyer'],
      ['kitchen', 'passage'],
    ],
    cuts: [
      { room: 'foyer', side: 's', kind: 'door', w: 0.9, at: 0.12 },
      { room: 'bed', side: 'w', kind: 'door', w: 0.8, at: 2.62 },
      { room: 'wc', side: 'n', kind: 'door', w: 0.7, at: 0.2 },
      { room: 'bath', side: 'n', kind: 'door', w: 0.7, at: 0.25 },
      { room: 'living', side: 'n', kind: 'window', w: 1.8 },
      { room: 'kitchen', side: 'n', kind: 'window', w: 1, sill: 1.1 },
      { room: 'bed', side: 'n', kind: 'window', w: 1.6 },
      { room: 'bath', side: 'e', kind: 'window', w: 0.5, sill: 1.5 },
    ],
    items: [
      { model: 'sofa', at: [0.62, 1.85], rot: -90, tone: 'lilac', scale: 0.9 },
      { model: 'tv-stand', at: [2.62, 1.85], rot: 90, tone: 'oak', scale: 0.7 },
      { model: 'small-indoor-plant', at: [0.42, 0.42], tone: 'plant' },
      { model: 'dining-table', at: [1.75, 4.2], tone: 'oak', scale: 0.62 },
      { model: 'dining-chair', at: [1.75, 3.72], tone: 'oak', scale: 0.9 },
      { model: 'kitchen-counter', at: [4.46, 0.78], rot: 90, tone: 'white', scale: 0.8 },
      { model: 'stove', at: [4.46, 1.72], rot: 90, tone: 'steel', scale: 0.9 },
      { model: 'fridge', at: [3.3, 2.05], rot: -90, tone: 'white', scale: 0.9 },
      { model: 'double-bed', at: [6.62, 1.2], tone: 'bed', scale: 0.92 },
      { model: 'bedside-table', at: [5.42, 0.42], tone: 'oak', scale: 0.9 },
      { model: 'table-lamp', at: [5.42, 0.42], y: 0.44, tone: 'white', scale: 0.8, noPlan: true },
      { model: 'toilet', at: [4.4, 4.46], rot: 180, tone: 'white' },
      { model: 'bathroom-sink', at: [3.32, 4.46], rot: 180, tone: 'white', scale: 0.55 },
      { model: 'toilet', at: [6.35, 4.46], rot: 180, tone: 'white' },
      { model: 'bathroom-sink', at: [5.3, 4.46], rot: 180, tone: 'white', scale: 0.55 },
    ],
    lamps: [
      [1.45, 2.3, 2.2],
      [3.86, 2.3, 1.3],
      [6.3, 2.3, 1.8],
      [3.86, 2.3, 3.05],
    ],
    walk: [
      [1.7, 1.1],
      [1.85, 2.4],
      [2.6, 3.03],
      [3.9, 3.03],
      [4.84, 3.03],
      [5.5, 2.95],
      [6.5, 2.75],
      [7.15, 2.95],
      [6.5, 3.2],
      [5.5, 3.1],
      [4.84, 3.03],
      [3.9, 3.08],
      [2.6, 3.2],
      [1.6, 3.2],
      [1.45, 2.2],
    ],
  }),
  two: unit({
    beds: '2 bed',
    carpet: 51.03,
    spaces: [
      { id: 'main', name: 'Main bedroom', rect: [0, 0, 3.05, 3.93] },
      { id: 'second', name: 'Bedroom 2', rect: [3.05, 0, 5.64, 2.89] },
      { id: 'kitchen', name: 'Kitchen', rect: [5.64, 0, 7.9, 2.89] },
      { id: 'dry', name: 'Dry balcony', rect: [5.64, -1.14, 7.9, 0], balcony: true, quiet: true },
      { id: 'living', name: 'Living', rect: [7.9, 0, 10.95, 4.6] },
      { id: 'passage', name: 'Passage', rect: [3.05, 2.89, 7.9, 3.93], quiet: true },
      { id: 'bath', name: 'Bath', rect: [3.05, 3.93, 5.31, 5.27] },
      { id: 'wc', name: 'WC', rect: [5.64, 3.93, 6.98, 6.14] },
    ],
    open: [
      ['living', 'passage'],
      ['kitchen', 'passage'],
    ],
    cuts: [
      { room: 'living', side: 's', kind: 'door', w: 0.95, at: 1.83 },
      { room: 'main', side: 'e', kind: 'door', w: 0.8, at: 3.0 },
      { room: 'second', side: 's', kind: 'door', w: 0.8, at: 0.3 },
      { room: 'bath', side: 'n', kind: 'door', w: 0.7, at: 0.4 },
      { room: 'wc', side: 'n', kind: 'door', w: 0.7, at: 0.3 },
      { room: 'dry', side: 's', kind: 'door', w: 0.75, at: 0.75 },
      { room: 'main', side: 'n', kind: 'window', w: 1.5 },
      { room: 'second', side: 'n', kind: 'window', w: 1.4 },
      { room: 'living', side: 'n', kind: 'window', w: 1.8 },
      { room: 'bath', side: 's', kind: 'window', w: 0.5, sill: 1.5 },
      { room: 'wc', side: 's', kind: 'window', w: 0.5, sill: 1.5 },
    ],
    items: [
      { model: 'double-bed', at: [1.2, 1.55], rot: -90, tone: 'bed', scale: 0.92 },
      { model: 'bedside-table', at: [0.42, 0.42], tone: 'oak', scale: 0.9 },
      { model: 'table-lamp', at: [0.42, 0.42], y: 0.44, tone: 'white', scale: 0.8, noPlan: true },
      { model: 'bookshelf', at: [1.1, 3.62], rot: 180, tone: 'oak', scale: 0.9 },
      { model: 'single-bed', at: [5.02, 1.2], tone: 'bed', scale: 0.92 },
      { model: 'office-table', at: [3.72, 0.45], tone: 'oak', scale: 0.8 },
      { model: 'office-chair', at: [3.72, 1.1], rot: 180, tone: 'lilac', scale: 0.9 },
      { model: 'kitchen-counter', at: [6.03, 0.85], rot: -90, tone: 'white', scale: 0.8 },
      { model: 'stove', at: [6.03, 1.8], rot: -90, tone: 'steel', scale: 0.9 },
      { model: 'fridge', at: [7.48, 2.3], rot: 90, tone: 'white', scale: 0.9 },
      { model: 'kitchen-counter', at: [7.5, 1.2], rot: 90, tone: 'island', scale: 0.8 },
      { model: 'sofa', at: [10.33, 1.6], rot: 90, tone: 'lilac', scale: 0.9 },
      { model: 'tv-stand', at: [8.17, 1.6], rot: -90, tone: 'oak', scale: 0.7 },
      { model: 'indoor-plant', at: [10.45, 0.45], tone: 'plant', scale: 0.7 },
      { model: 'dining-table', at: [8.62, 4.1], tone: 'oak', scale: 0.62 },
      { model: 'dining-chair', at: [9.45, 4.1], rot: 90, tone: 'oak', scale: 0.9 },
      { model: 'toilet', at: [4.85, 4.83], rot: 180, tone: 'white' },
      { model: 'bathroom-sink', at: [3.5, 4.83], rot: 180, tone: 'white', scale: 0.55 },
      { model: 'toilet', at: [6.31, 5.7], rot: 180, tone: 'white' },
      { model: 'small-indoor-plant', at: [7.45, -0.6], tone: 'plant' },
    ],
    lamps: [
      [9.4, 2.3, 2],
      [6.77, 2.3, 1.5],
      [4.35, 2.3, 1.5],
      [5.4, 2.3, 3.41],
    ],
    walk: [
      [9.35, 1.1],
      [9.4, 2.5],
      [8.7, 3.3],
      [7.4, 3.41],
      [5.6, 3.41],
      [4.3, 3.41],
      [3.75, 3.15],
      [3.75, 2.6],
      [3.9, 1.9],
      [4.25, 1.6],
      [4.1, 2.2],
      [3.75, 2.75],
      [3.9, 3.3],
      [5.2, 3.5],
      [7.2, 3.5],
      [8.8, 3.55],
      [9.7, 3.2],
      [9.85, 2.0],
    ],
  }),
  study: unit({
    beds: '2 bed and study',
    carpet: 69.15,
    spaces: [
      { id: 'living', name: 'Living', rect: [0, 0, 3.2, 6.14] },
      { id: 'kitchen', name: 'Kitchen', rect: [3.2, 0, 5.79, 3.2] },
      { id: 'dry', name: 'Dry balcony', rect: [3.2, -1.14, 5.79, 0], balcony: true, quiet: true },
      { id: 'second', name: 'Bedroom 2', rect: [5.79, 0, 8.84, 3.2] },
      { id: 'main', name: 'Main bedroom', rect: [8.84, 1.14, 12.04, 4.34] },
      { id: 'passage', name: 'Passage', rect: [3.2, 3.2, 8.84, 4.34], quiet: true },
      { id: 'study', name: 'Study', rect: [3.2, 4.34, 5.79, 6.95] },
      { id: 'wc', name: 'WC', rect: [5.79, 4.34, 8.05, 5.84] },
      { id: 'bath', name: 'Bath', rect: [8.05, 4.34, 10.31, 5.84] },
      { id: 'store', name: 'Store', rect: [10.31, 4.34, 11.81, 5.1], quiet: true },
    ],
    open: [
      ['living', 'passage'],
      ['kitchen', 'passage'],
    ],
    cuts: [
      { room: 'living', side: 's', kind: 'door', w: 0.95, at: 0.4 },
      { room: 'second', side: 's', kind: 'door', w: 0.8, at: 0.3 },
      { room: 'main', side: 'w', kind: 'door', w: 0.8, at: 2.21 },
      { room: 'study', side: 'n', kind: 'door', w: 0.8, at: 0.3 },
      { room: 'wc', side: 'n', kind: 'door', w: 0.7, at: 0.3 },
      { room: 'bath', side: 'n', kind: 'door', w: 0.7, at: 1.09 },
      { room: 'store', side: 'n', kind: 'door', w: 0.7, at: 0.3 },
      { room: 'dry', side: 's', kind: 'door', w: 0.75, at: 0.9 },
      { room: 'living', side: 'n', kind: 'window', w: 1.8 },
      { room: 'second', side: 'n', kind: 'window', w: 1.5 },
      { room: 'main', side: 'n', kind: 'window', w: 1.5 },
      { room: 'main', side: 'e', kind: 'window', w: 1.2 },
      { room: 'study', side: 'e', kind: 'window', w: 0.8, at: 1.65 },
      { room: 'wc', side: 's', kind: 'window', w: 0.5, sill: 1.5 },
      { room: 'bath', side: 's', kind: 'window', w: 0.5, sill: 1.5 },
    ],
    items: [
      { model: 'sofa', at: [0.62, 1.7], rot: -90, tone: 'lilac' },
      { model: 'tv-stand', at: [2.93, 1.7], rot: 90, tone: 'oak', scale: 0.7 },
      { model: 'indoor-plant', at: [0.45, 0.45], tone: 'plant', scale: 0.7 },
      { model: 'dining-table', at: [2.05, 5.1], tone: 'oak', scale: 0.7 },
      { model: 'dining-chair', at: [2.05, 4.55], tone: 'oak', scale: 0.9 },
      { model: 'dining-chair', at: [2.05, 5.65], rot: 180, tone: 'oak', scale: 0.9 },
      { model: 'kitchen-counter', at: [3.6, 0.95], rot: -90, tone: 'white', scale: 0.85 },
      { model: 'stove', at: [3.6, 2.0], rot: -90, tone: 'steel', scale: 0.9 },
      { model: 'fridge', at: [5.37, 2.6], rot: 90, tone: 'white', scale: 0.9 },
      { model: 'kitchen-counter', at: [5.38, 1.3], rot: 90, tone: 'island', scale: 0.85 },
      { model: 'single-bed', at: [8.2, 1.2], tone: 'bed', scale: 0.92 },
      { model: 'office-table', at: [6.5, 0.45], tone: 'oak', scale: 0.8 },
      { model: 'office-chair', at: [6.5, 1.1], rot: 180, tone: 'lilac', scale: 0.9 },
      { model: 'double-bed', at: [10.75, 2.32], tone: 'bed', scale: 0.92 },
      { model: 'bedside-table', at: [9.45, 1.55], tone: 'oak', scale: 0.9 },
      { model: 'table-lamp', at: [9.45, 1.55], y: 0.44, tone: 'white', scale: 0.8, noPlan: true },
      { model: 'office-table', at: [4.7, 6.55], rot: 180, tone: 'oak', scale: 0.8 },
      { model: 'office-chair', at: [4.7, 5.9], tone: 'lilac', scale: 0.9 },
      { model: 'bookshelf', at: [5.5, 5.2], rot: 90, tone: 'oak', scale: 0.8 },
      { model: 'toilet', at: [7.6, 5.4], rot: 180, tone: 'white' },
      { model: 'bathroom-sink', at: [6.25, 5.4], rot: 180, tone: 'white', scale: 0.55 },
      { model: 'toilet', at: [8.55, 5.4], rot: 180, tone: 'white' },
      { model: 'small-indoor-plant', at: [5.35, -0.6], tone: 'plant' },
    ],
    lamps: [
      [1.6, 2.3, 2.2],
      [4.5, 2.3, 1.6],
      [7.3, 2.3, 1.6],
      [6, 2.3, 3.77],
    ],
    walk: [
      [1.7, 1.1],
      [1.85, 2.6],
      [2.6, 3.6],
      [3.9, 3.77],
      [5.4, 3.77],
      [6.2, 3.6],
      [6.49, 3.2],
      [6.5, 2.5],
      [6.8, 1.9],
      [7.2, 2.1],
      [6.9, 2.7],
      [6.52, 3.2],
      [6.3, 3.75],
      [5.2, 3.9],
      [3.9, 3.9],
      [2.4, 4.0],
      [1.5, 3.6],
      [1.45, 2.2],
    ],
  }),
} satisfies Record<string, Unit>
