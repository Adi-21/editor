/**
 * Palm Grove, the example home on the landing page. One description feeds
 * the plan drawing, the 3D model and the walk, so the three views can never
 * disagree. Metres; x runs east, z runs south, origin at the north-west
 * corner of the outer wall. The same ground floor is the home on every floor
 * of the tower.
 */

export type Opening = {
  /** Distance from the wall's start to the opening's near edge. */
  at: number
  w: number
  kind: 'door' | 'window' | 'slider'
  sill?: number
  /** Doors: which end of the opening carries the hinge, and which side it swings to. */
  hinge?: 'start' | 'end'
  swing?: 1 | -1
}

export type Wall = {
  a: [number, number]
  b: [number, number]
  t: number
  h?: number
  open?: Opening[]
}

export const HOUSE = { w: 12, d: 9, wallHeight: 2.7 }

export const WALLS: Wall[] = [
  // Outer walls
  {
    a: [0, 0],
    b: [12, 0],
    t: 0.2,
    open: [
      { at: 1.35, w: 1.9, kind: 'window' },
      { at: 5.55, w: 0.7, kind: 'window', sill: 1.4 },
      { at: 8.7, w: 1.7, kind: 'window' },
    ],
  },
  {
    a: [12, 0],
    b: [12, 9],
    t: 0.2,
    open: [
      { at: 1.65, w: 2.1, kind: 'window' },
      { at: 6.6, w: 1.4, kind: 'window' },
    ],
  },
  {
    a: [0, 9],
    b: [12, 9],
    t: 0.2,
    open: [
      { at: 1.65, w: 3.55, kind: 'slider' },
      { at: 8.75, w: 1.65, kind: 'window' },
    ],
  },
  {
    a: [0, 0],
    b: [0, 9],
    t: 0.2,
    open: [
      { at: 1.3, w: 1.55, kind: 'window' },
      { at: 5.1, w: 0.9, kind: 'door', hinge: 'end', swing: -1 },
    ],
  },
  // Inner walls
  {
    a: [0, 4],
    b: [4.6, 4],
    t: 0.14,
    open: [{ at: 3.62, w: 0.9, kind: 'door', hinge: 'end', swing: -1 }],
  },
  { a: [4.6, 0], b: [4.6, 4], t: 0.14 },
  {
    a: [4.6, 2.8],
    b: [7.2, 2.8],
    t: 0.14,
    open: [{ at: 0.9, w: 0.75, kind: 'door', hinge: 'end', swing: -1 }],
  },
  {
    a: [7.2, 0],
    b: [7.2, 5.4],
    t: 0.14,
    open: [{ at: 2.97, w: 0.9, kind: 'door', hinge: 'end', swing: -1 }],
  },
  { a: [7.2, 5.4], b: [12, 5.4], t: 0.14 },
  { a: [7.2, 8.05], b: [7.2, 9], t: 0.14 },
  // Balcony rail
  { a: [1.14, 9], b: [1.14, 10.64], t: 0.06, h: 1 },
  { a: [1.14, 10.64], b: [6.08, 10.64], t: 0.06, h: 1 },
  { a: [6.08, 10.64], b: [6.08, 9], t: 0.06, h: 1 },
]

export const BALCONY = { x0: 1.14, x1: 6.08, z1: 10.64 }

/**
 * The house's upper floor: its floor level, how far south it reaches (the rest
 * of the slab is a terrace), and the roof's rise and overhang.
 */
export const UPPER = { y: 2.9, d: 5.4, wallHeight: 2.6, ridge: 1.15, eave: 0.45 }

export const UPPER_WALLS: Wall[] = [
  {
    a: [0, 0],
    b: [12, 0],
    t: 0.2,
    open: [
      { at: 1.4, w: 1.9, kind: 'window' },
      { at: 5.4, w: 1.2, kind: 'window', sill: 1.2 },
      { at: 8.7, w: 1.9, kind: 'window' },
    ],
  },
  { a: [12, 0], b: [12, 5.4], t: 0.2, open: [{ at: 1.6, w: 2.2, kind: 'window' }] },
  {
    a: [0, 5.4],
    b: [12, 5.4],
    t: 0.2,
    open: [
      { at: 4, w: 1.5, kind: 'window' },
      { at: 6.9, w: 3.6, kind: 'slider' },
    ],
  },
  { a: [0, 0], b: [0, 5.4], t: 0.2, open: [{ at: 1.5, w: 1.6, kind: 'window' }] },
  {
    a: [6, 0],
    b: [6, 5.4],
    t: 0.14,
    open: [{ at: 3.9, w: 0.9, kind: 'door', hinge: 'end', swing: -1 }],
  },
]

/** The glass rail round the terrace: [from, to]. */
export const TERRACE_RAIL: [[number, number], [number, number]][] = [
  [
    [0, 5.4],
    [0, 9],
  ],
  [
    [0, 9],
    [12, 9],
  ],
  [
    [12, 9],
    [12, 5.4],
  ],
]

/** The stair's footprint in the living room. It climbs from x1 to x0. */
export const STAIR = { x0: 0.15, x1: 3.45, z0: 4.09, z1: 5.11 }

export type Room = { name: string; area: string; at: [number, number] }

export const ROOMS: Room[] = [
  { name: 'Main bedroom', area: '18.4 m²', at: [3.05, 2.95] },
  { name: 'Bath', area: '7.3 m²', at: [5.9, 1.4] },
  { name: 'Bedroom 2', area: '25.9 m²', at: [9.3, 3.9] },
  { name: 'Living', area: '36.5 m²', at: [5.5, 4.75] },
  { name: 'Kitchen', area: '16.9 m²', at: [9.85, 8.2] },
]

/** The room that holds this point of the ground floor. The living room is whatever the others leave. */
export function roomAt(x: number, z: number) {
  if (x < 0 || z < 0 || x > HOUSE.w || z > HOUSE.d) return null
  const named = (name: string) => ROOMS.find((room) => room.name === name) ?? null
  if (x < 4.6 && z < 4) return named('Main bedroom')
  if (x > 4.6 && x < 7.2 && z < 2.8) return named('Bath')
  if (x > 7.2 && z < 5.4) return named('Bedroom 2')
  if (x > 7.2) return named('Kitchen')
  return named('Living')
}

/** Dimension chains drawn outside the plan: [from, to, label]. */
export const DIMS_TOP: [number, number, string][] = [
  [0, 4.6, '4.60'],
  [4.6, 7.2, '2.60'],
  [7.2, 12, '4.80'],
]
export const DIMS_LEFT: [number, number, string][] = [
  [0, 4, '4.00'],
  [4, 9, '5.00'],
]

export type Tone =
  | 'white'
  | 'lilac'
  | 'oak'
  | 'bed'
  | 'plant'
  | 'island'
  | 'steel'
  | 'dark'
  | 'shade'

export type Item = {
  model: string
  at: [number, number]
  /** Degrees, turning clockwise seen from above. */
  rot?: number
  scale?: number
  y?: number
  tone: Tone
  /** Left out of the plan drawing (things that sit on other things). */
  noPlan?: boolean
  /** Only in the tower's flat, where the house has its stair. */
  flatOnly?: boolean
}

/**
 * A scanned piece of furniture that stands in for a drawn one. It is `wide` metres across its
 * own x whatever the drawn piece's scale, and keeps its proportions unless `deep` or `high`
 * say otherwise. `turn` faces it the way the drawn piece faced. `lift` brightens its darkest
 * parts this many times: a near-black frame reads as a line drawn round the piece.
 */
export type Real = {
  model: string
  wide: number
  deep?: number
  high?: number
  turn?: number
  lift?: number
}

/** The scanned piece that stands where each drawn kind is placed in the house. */
export const REAL: Record<string, Real> = {
  sofa: { model: 'sofa-fabric', wide: 2.05, lift: 7 },
  'livingroom-chair': { model: 'armchair', wide: 0.72 },
  'coffee-table': { model: 'coffee-table-wood', wide: 0.6, turn: 90 },
  'dining-table': { model: 'wood-table', wide: 1.8, deep: 0.9, high: 0.76 },
  'dining-chair': { model: 'leather-chair', wide: 0.45, lift: 4 },
  'office-table': { model: 'wood-table', wide: 1.4, deep: 0.62, high: 0.75 },
  'office-chair': { model: 'armchair', wide: 0.66 },
  'bedside-table': { model: 'side-table', wide: 0.48 },
  'tv-stand': { model: 'cabinet', wide: 1.3 },
  'indoor-plant': { model: 'potted-plant', wide: 0.7 },
  'small-indoor-plant': { model: 'potted-plant', wide: 0.45 },
}

export const ITEMS: Item[] = [
  // Main bedroom
  { model: 'rectangular-carpet', at: [2.17, 2.2], tone: 'white', scale: 0.9, noPlan: true },
  { model: 'double-bed', at: [2.17, 1.22], tone: 'bed' },
  { model: 'bedside-table', at: [0.88, 0.45], tone: 'oak' },
  { model: 'bedside-table', at: [3.4, 0.45], tone: 'oak' },
  { model: 'table-lamp', at: [0.88, 0.45], y: 0.48, tone: 'white', scale: 0.8, noPlan: true },
  { model: 'small-indoor-plant', at: [4.2, 0.48], tone: 'plant' },
  // Bath
  { model: 'bathroom-sink', at: [5.55, 0.48], tone: 'white', scale: 0.6 },
  { model: 'toilet', at: [6.75, 0.34], tone: 'white' },
  // Bedroom 2
  { model: 'rectangular-carpet', at: [9.55, 2.65], tone: 'white', scale: 0.9, noPlan: true },
  { model: 'office-table', at: [8.33, 0.5], tone: 'oak' },
  { model: 'computer', at: [8.33, 0.4], y: 0.75, tone: 'dark', noPlan: true },
  { model: 'office-chair', at: [8.33, 1.3], rot: 180, tone: 'lilac' },
  { model: 'bedside-table', at: [10.28, 0.45], tone: 'oak' },
  { model: 'table-lamp', at: [10.28, 0.45], y: 0.48, tone: 'white', scale: 0.8, noPlan: true },
  { model: 'single-bed', at: [11.2, 1.37], tone: 'bed' },
  { model: 'tv-stand', at: [9.63, 5.03], y: 0.21, rot: 180, tone: 'oak', scale: 0.7 },
  { model: 'indoor-plant', at: [11.45, 4.85], tone: 'plant', scale: 0.8 },
  // Living
  { model: 'indoor-plant', at: [0.57, 4.5], tone: 'plant', flatOnly: true },
  { model: 'bookshelf', at: [2.67, 4.25], tone: 'oak', flatOnly: true },
  { model: 'bookshelf', at: [3.6, 4.25], tone: 'oak', flatOnly: true },
  {
    model: 'rectangular-carpet',
    at: [2.2, 7.2],
    rot: 90,
    tone: 'white',
    scale: 1.15,
    noPlan: true,
  },
  { model: 'sofa', at: [0.8, 7.13], rot: -90, tone: 'lilac' },
  { model: 'coffee-table', at: [2.42, 7.2], rot: 90, tone: 'oak', scale: 0.8 },
  { model: 'livingroom-chair', at: [3.75, 7.23], rot: 90, tone: 'lilac', scale: 0.85 },
  { model: 'floor-lamp', at: [0.52, 8.5], tone: 'white' },
  { model: 'dining-table', at: [5.75, 6.8], rot: 90, tone: 'oak', scale: 0.84 },
  { model: 'dining-chair', at: [5.05, 6.35], rot: -90, tone: 'oak' },
  { model: 'dining-chair', at: [5.05, 7.25], rot: -90, tone: 'oak' },
  { model: 'dining-chair', at: [6.45, 6.35], rot: 90, tone: 'oak' },
  { model: 'dining-chair', at: [6.45, 7.25], rot: 90, tone: 'oak' },
  { model: 'indoor-plant', at: [6.75, 8.45], tone: 'plant', scale: 0.8 },
  // Kitchen
  { model: 'kitchen-counter', at: [8.5, 5.83], tone: 'white' },
  { model: 'stove', at: [9.95, 5.86], tone: 'steel' },
  { model: 'kitchen-counter', at: [10.95, 5.83], tone: 'white', scale: 0.55 },
  { model: 'fridge', at: [11.58, 6.75], rot: 90, tone: 'white' },
  { model: 'kitchen-counter', at: [9.58, 7.2], tone: 'island', scale: 0.95 },
  // Balcony
  { model: 'small-indoor-plant', at: [1.6, 10.2], tone: 'plant' },
  { model: 'lounge-chair', at: [2.9, 9.85], rot: -65, tone: 'white' },
  { model: 'small-indoor-plant', at: [5.65, 10.25], tone: 'plant' },
]

/** The house's upper floor and terrace. Heights are above that floor. */
export const UPPER_ITEMS: Item[] = [
  { model: 'rectangular-carpet', at: [2.7, 2.3], tone: 'white', scale: 0.9 },
  { model: 'double-bed', at: [2.7, 1.25], tone: 'bed' },
  { model: 'bedside-table', at: [1.4, 0.45], tone: 'oak' },
  { model: 'bedside-table', at: [4, 0.45], tone: 'oak' },
  { model: 'table-lamp', at: [1.4, 0.45], y: 0.48, tone: 'white', scale: 0.8 },
  { model: 'rectangular-carpet', at: [9, 2.3], tone: 'white', scale: 0.9 },
  { model: 'sofa', at: [9, 0.8], tone: 'lilac' },
  { model: 'coffee-table', at: [9, 2.3], tone: 'oak', scale: 0.8 },
  { model: 'indoor-plant', at: [11.35, 0.6], tone: 'plant', scale: 0.8 },
  { model: 'floor-lamp', at: [6.65, 0.55], tone: 'white' },
  { model: 'sunbed', at: [2.1, 7.5], tone: 'white', scale: 1.2 },
  { model: 'sunbed', at: [3.5, 7.5], tone: 'white', scale: 1.2 },
  { model: 'patio-umbrella', at: [2.8, 7.1], tone: 'shade', scale: 0.72 },
  { model: 'lounge-chair', at: [8.6, 7.5], rot: -25, tone: 'white' },
  { model: 'small-indoor-plant', at: [11.4, 8.45], tone: 'plant' },
  { model: 'small-indoor-plant', at: [0.6, 8.45], tone: 'plant' },
  { model: 'indoor-plant', at: [5.9, 6], tone: 'plant', scale: 0.8 },
]

/** Lamps on the upper floor: [x, height above that floor, z]. */
export const UPPER_LAMPS: [number, number, number][] = [
  [1.4, 1.05, 0.45],
  [6.65, 1.7, 0.55],
  [9, 2.05, 5.15],
]

/** Where the lamps are: [x, height, z]. The first three sit on furniture, the rest hang on walls. */
export const LAMPS: [number, number, number][] = [
  [0.52, 1.7, 8.5],
  [0.88, 1.05, 0.45],
  [10.28, 1.05, 0.45],
  [5.9, 2.05, 0.22],
  [11.78, 2.05, 4.3],
  [9.6, 2.05, 5.6],
  [7.08, 2.05, 8.5],
]

/** A line of wiring or pipe: the corners it turns at, each [x, height, z]. */
export type Run = [number, number, number][]
export type Service = { name: string; ink: string; bore: number; runs: Run[] }

/**
 * What runs behind the walls. A line that starts on a corner of an earlier one branches off
 * it there, and every line ends at a fitting: a light, a socket, a tap or a waste.
 */
export const SERVICES = {
  power: {
    name: 'Power',
    ink: '#F08A24',
    bore: 0.032,
    runs: [
      // From the board by the front door, along the living room to the kitchen.
      [
        [0.14, 1.5, 6.6],
        [0.14, 2.55, 6.6],
        [2.2, 2.55, 6.6],
        [5.75, 2.55, 6.6],
        [9.6, 2.55, 6.6],
        [9.6, 2.55, 7.2],
      ],
      [
        [2.2, 2.55, 6.6],
        [2.2, 2.55, 7.3],
      ],
      [
        [5.75, 2.55, 6.6],
        [5.75, 2.55, 6.85],
        [5.75, 2.05, 6.85],
      ],
      [
        [0.14, 2.55, 6.6],
        [0.14, 2.55, 8.5],
        [0.14, 0.4, 8.5],
      ],
      // Main bedroom
      [
        [2.2, 2.55, 6.6],
        [2.2, 2.55, 2],
      ],
      [
        [2.2, 2.55, 2],
        [2.2, 2.55, 0.14],
        [0.88, 2.55, 0.14],
        [0.88, 0.6, 0.14],
      ],
      [
        [2.2, 2.55, 0.14],
        [3.4, 2.55, 0.14],
        [3.4, 0.6, 0.14],
      ],
      // Bath and bedroom 2
      [
        [5.75, 2.55, 6.6],
        [5.75, 2.55, 4.2],
        [5.75, 2.55, 1.4],
      ],
      [
        [5.75, 2.55, 4.2],
        [9.6, 2.55, 4.2],
        [9.6, 2.55, 2.7],
      ],
      [
        [9.6, 2.55, 2.7],
        [9.6, 2.55, 0.14],
        [8.33, 2.55, 0.14],
        [8.33, 0.6, 0.14],
      ],
      // Kitchen
      [
        [9.6, 2.55, 6.6],
        [9.6, 2.55, 5.55],
        [10.95, 2.55, 5.55],
        [10.95, 1.15, 5.55],
      ],
      [
        [10.95, 2.55, 5.55],
        [11.86, 2.55, 5.55],
        [11.86, 2.55, 6.75],
        [11.86, 0.6, 6.75],
      ],
      // Up to the floor above
      [
        [0.14, 2.55, 6.6],
        [0.14, 2.55, 5.1],
        [0.14, 5.35, 5.1],
        [0.14, 5.35, 2.7],
        [3, 5.35, 2.7],
        [9, 5.35, 2.7],
      ],
      [
        [3, 5.35, 2.7],
        [3, 5.35, 0.14],
        [1.4, 5.35, 0.14],
        [1.4, 3.5, 0.14],
      ],
      [
        [9, 5.35, 2.7],
        [9, 5.35, 5.2],
        [9, 4.95, 5.2],
      ],
    ],
  },
  cold: {
    name: 'Cold water',
    ink: '#2F7BEA',
    bore: 0.036,
    runs: [
      // In through the north wall to the basin, the toilet and the heater.
      [
        [6, 0.35, -0.6],
        [6, 0.35, 0.12],
        [5.45, 0.35, 0.12],
        [5.45, 0.82, 0.12],
      ],
      [
        [6, 0.35, 0.12],
        [6.4, 0.35, 0.12],
        [6.75, 0.35, 0.12],
      ],
      [
        [6.4, 0.35, 0.12],
        [6.4, 1.6, 0.12],
      ],
      // Over the door to the kitchen tap.
      [
        [6.75, 0.35, 0.12],
        [7.05, 0.35, 0.12],
        [7.05, 2.42, 0.12],
        [7.05, 2.42, 5.55],
        [8.5, 2.42, 5.55],
        [8.5, 0.95, 5.55],
      ],
    ],
  },
  hot: {
    name: 'Hot water',
    ink: '#E5484D',
    bore: 0.036,
    runs: [
      // From the heater on the bathroom wall.
      [
        [6.52, 1.75, 0.2],
        [6.52, 0.5, 0.2],
        [5.67, 0.5, 0.2],
        [5.67, 0.82, 0.2],
      ],
      [
        [6.52, 0.5, 0.2],
        [6.93, 0.5, 0.2],
        [6.93, 2.28, 0.2],
        [6.93, 2.28, 5.63],
        [8.64, 2.28, 5.63],
        [8.64, 0.95, 5.63],
      ],
    ],
  },
  drain: {
    name: 'Drainage',
    ink: '#1F9D6B',
    bore: 0.055,
    runs: [
      // The basin's waste, out through the wall and along it to the main drain.
      [
        [5.55, 0.45, 0.3],
        [5.55, 0.1, 0.3],
        [5.55, 0.1, -0.45],
        [6.75, 0.1, -0.45],
        [12.45, 0.1, -0.45],
        [12.45, 0.1, -1.7],
      ],
      [
        [6.75, 0.25, 0.34],
        [6.75, 0.1, 0.34],
        [6.75, 0.1, -0.45],
      ],
      // The stack that lets air in, up the outside wall.
      [
        [6.75, 0.1, -0.45],
        [6.75, 5.2, -0.45],
      ],
      // The kitchen's waste, under the counters and round the corner.
      [
        [8.5, 0.6, 5.7],
        [8.5, 0.1, 5.7],
        [12.45, 0.1, 5.7],
        [12.45, 0.1, -0.45],
      ],
    ],
  },
} satisfies Record<string, Service>

/** The route the walk follows, a closed loop through the living room and bedroom 2. */
export const WALK_PATH: [number, number][] = [
  [1.3, 5.85],
  [3.4, 5.75],
  [4.4, 6.3],
  [4.3, 8.2],
  [6.3, 8.35],
  [7.6, 6.6],
  [6.6, 4.6],
  [6.4, 3.45],
  [8.2, 3.45],
  [9.6, 3.9],
  [8.2, 3.6],
  [6.2, 3.7],
  [4.7, 5.1],
  [2.6, 5.6],
]

/** Door swings as the plan draws them: hinge point, start angle, sweep (degrees), radius. */
export function doorSwings() {
  const swings: { x: number; z: number; from: number; sweep: number; r: number }[] = []
  for (const wall of WALLS) {
    const dx = wall.b[0] - wall.a[0]
    const dz = wall.b[1] - wall.a[1]
    const len = Math.hypot(dx, dz)
    const dir = Math.atan2(dz, dx)
    for (const o of wall.open ?? []) {
      if (o.kind !== 'door') continue
      const along = o.hinge === 'end' ? o.at + o.w : o.at
      const x = wall.a[0] + (dx / len) * along
      const z = wall.a[1] + (dz / len) * along
      const closed = o.hinge === 'end' ? dir + Math.PI : dir
      const turn = (o.hinge === 'end' ? -1 : 1) * (o.swing ?? 1)
      swings.push({ x, z, from: closed, sweep: (turn * Math.PI) / 2, r: o.w })
    }
  }
  return swings
}
