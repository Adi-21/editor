import { UNITS, type Unit } from './units'

/** Floor to floor, and the height of the podium the tower stands on. */
export const STEP = 3
export const PODIUM = 9.6

/**
 * Where something stands on the floor: a point (x, z) of its own plan lands at
 * (a·x + c·z + e, b·x + d·z + f). Metres; x runs east and z runs south.
 */
export type Place = { a: number; b: number; c: number; d: number; e: number; f: number }

const DEG = Math.PI / 180

/** Mirrors a plan left to right if asked, turns it clockwise seen from above, then moves it. */
function place(x: number, z: number, turn = 0, mirrored = false): Place {
  const cos = Math.round(Math.cos(turn * DEG) * 1e6) / 1e6
  const sin = Math.round(Math.sin(turn * DEG) * 1e6) / 1e6
  const hand = mirrored ? -1 : 1
  return { a: hand * cos, b: hand * sin, c: -sin, d: cos, e: x, f: z }
}

/** `inner` placed inside something that is itself placed by `outer`. */
function within(outer: Place, inner: Place): Place {
  return {
    a: outer.a * inner.a + outer.c * inner.b,
    b: outer.b * inner.a + outer.d * inner.b,
    c: outer.a * inner.c + outer.c * inner.d,
    d: outer.b * inner.c + outer.d * inner.d,
    e: outer.a * inner.e + outer.c * inner.f + outer.e,
    f: outer.b * inner.e + outer.d * inner.f + outer.f,
  }
}

export const onFloor = (at: Place, x: number, z: number): [number, number] => [
  at.a * x + at.c * z + at.e,
  at.b * x + at.d * z + at.f,
]

/** The point of a plan that lands at (x, z) on the floor. */
export function offFloor(at: Place, x: number, z: number): [number, number] {
  const turn = at.a * at.d - at.b * at.c
  const dx = x - at.e
  const dz = z - at.f
  return [(at.d * dx - at.c * dz) / turn, (at.a * dz - at.b * dx) / turn]
}

export const mirrored = (at: Place) => at.a * at.d - at.b * at.c < 0

/**
 * The typical floor: thirteen homes in two wings. The west wing runs east to west, with
 * four homes along its north side and three along its south. The east wing is turned 45°
 * and its homes stand round the lift lobby. A wing's own drawing has x along its length.
 */
const WEST = place(0, 0)
const EAST = place(41.6, 13.7, 45)

type Rect = [number, number, number, number]
export type Home = { no: string; unit: Unit; at: Place }
export type Slab = { rect: Rect; at: Place }

const HOMES_DRAWN: [string, Unit, Place][] = [
  ['01', UNITS.two, within(WEST, place(31.12, 23.9, 180))],
  ['02', UNITS.one, within(WEST, place(12.24, 23.9, 180, true))],
  ['03', UNITS.study, within(WEST, place(12.04, 23.9, 180))],
  ['04', UNITS.study, within(WEST, place(12.04, 0, 0, true))],
  ['05', UNITS.one, within(WEST, place(12.24, 0))],
  ['06', UNITS.one, within(WEST, place(27.9, 0, 0, true))],
  ['07', UNITS.two, within(WEST, place(39.05, 0, 0, true))],
  ['08', UNITS.one, within(EAST, place(-0.2, -7, 0, true))],
  ['09', UNITS.two, within(EAST, place(0.3, -7))],
  ['10', UNITS.two, within(EAST, place(23.65, -7, 0, true))],
  ['11', UNITS.one, within(EAST, place(20.5, 0.3, 90))],
  ['12', UNITS.two, within(EAST, place(23.6, 15.2, 180))],
  ['13', UNITS.two, within(EAST, place(0.6, 15.2, 180, true))],
]

/** The corridors and lobbies the homes open onto. */
const PASSAGES_DRAWN: [Place, Rect][] = [
  [WEST, [10.3, 6.2, 13.6, 17.7]],
  [WEST, [10.3, 10.3, 32.6, 12.1]],
  [WEST, [28, 4.7, 31.3, 10.3]],
  [WEST, [26.6, 6.65, 28, 10.3]],
  [WEST, [20.2, 12.1, 23.2, 19.2]],
  [EAST, [-9, 4.3, 11.65, 5.8]],
  [EAST, [-1.5, -0.4, 0, 4.3]],
  [EAST, [11.65, -2.3, 13.85, 10.5]],
  [EAST, [9.6, -2.3, 11.65, -0.3]],
  [EAST, [13.85, -2.3, 14.3, -0.3]],
  [EAST, [10.2, 8.4, 14.3, 10.5]],
]

const LIFTS_DRAWN: [Place, Rect][] = [
  [WEST, [27.8, 12.3, 30.2, 14.9]],
  ...[0, 1, 2, 3, 4].map((car): [Place, Rect] => [
    EAST,
    [-5.5 + car * 2.44, 5.9, -3.3 + car * 2.44, 8.2],
  ]),
]

/** Each stair climbs along the long side of its rectangle. */
const STAIRS_DRAWN: [Place, Rect][] = [
  [WEST, [23.6, 12.3, 27.4, 15.4]],
  [EAST, [-6.3, 0.5, -1.7, 4.2]],
]

const corners = ([x0, z0, x1, z1]: Rect, at: Place) =>
  (
    [
      [x0, z0],
      [x1, z0],
      [x1, z1],
      [x0, z1],
    ] as const
  ).map(([x, z]) => onFloor(at, x, z))

const reach = [
  ...HOMES_DRAWN.flatMap(([, unit, at]) => unit.spaces.flatMap((space) => corners(space.rect, at))),
  ...PASSAGES_DRAWN.flatMap(([at, rect]) => corners(rect, at)),
]
const xs = reach.map(([x]) => x)
const zs = reach.map(([, z]) => z)
const middle = place(
  -(Math.min(...xs) + Math.max(...xs)) / 2,
  -(Math.min(...zs) + Math.max(...zs)) / 2,
)

/** The floor's half size. Everything below is measured from its middle. */
export const PLATE = {
  x: (Math.max(...xs) - Math.min(...xs)) / 2,
  z: (Math.max(...zs) - Math.min(...zs)) / 2,
}

const centred = (drawn: [Place, Rect][]): Slab[] =>
  drawn.map(([at, rect]) => ({ rect, at: within(middle, at) }))

export const HOMES: Home[] = HOMES_DRAWN.map(([no, unit, at]) => ({
  no,
  unit,
  at: within(middle, at),
}))
export const PASSAGES = centred(PASSAGES_DRAWN)
export const LIFTS = centred(LIFTS_DRAWN)
export const STAIRS = centred(STAIRS_DRAWN)
