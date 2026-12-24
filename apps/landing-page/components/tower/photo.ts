import { FLOORS } from './floors'

/** The size the tower's photographs were measured at. Day and dusk share one framing. */
export const PHOTO = { w: 2720, h: 1530 }

/**
 * The tower's front as the photographs show it: where its top floor and its foot meet each
 * of its corners, from the left edge to the right.
 */
const TOP: [number, number][] = [
  [1390, 256],
  [1627, 287],
  [1670, 315],
  [1731, 322],
  [1882, 326],
]
const FOOT: [number, number][] = [
  [1387, 1150],
  [1600, 1245],
  [1645, 1322],
  [1695, 1305],
  [1825, 1300],
]
/** The camera looks down on the tower, so a floor near the top is drawn taller than one at the foot. */
const NEARING = -0.0755

/** The line across the front at a share of its height, where 0 is the foot. */
function across(share: number) {
  const up = ((1 + NEARING) * share) / (1 + NEARING * share)
  return FOOT.map(([x, y], corner) => {
    const [tx, ty] = TOP[corner]!
    return [x + (tx - x) * up, y + (ty - y) * up] as const
  })
}

/** The outline of one floor on the photograph. Floors count from 1. */
export function band(floor: number) {
  const low = across((floor - 1) / FLOORS)
  const high = across(floor / FLOORS)
  return [...high, ...low.reverse()].map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
}

/** Where a floor's label hangs: off its right-hand end, as shares of the photograph. */
export function beside(floor: number) {
  const [x, y] = across((floor - 0.5) / FLOORS).at(-1)!
  return {
    left: `${((x / PHOTO.w) * 100).toFixed(2)}%`,
    top: `${((y / PHOTO.h) * 100).toFixed(2)}%`,
  }
}
