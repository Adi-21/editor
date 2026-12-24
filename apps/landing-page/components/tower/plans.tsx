import type { Ref } from 'react'
import type { Wall } from '../house/layout'
import {
  HOMES,
  type Home,
  LIFTS,
  mirrored,
  onFloor,
  PASSAGES,
  PLATE,
  type Place,
  type Slab,
  STAIRS,
} from './plate'
import { UNITS, type Unit } from './units'

type Point = readonly [number, number]

/** Words are set a hundred times their size and drawn at a hundredth, so no browser rounds them. */
const INK = 100
const round = (value: number) => Math.round(value * 1000) / 1000
const matrix = ({ a, b, c, d, e, f }: Place) => `matrix(${[a, b, c, d, e, f].map(round).join(' ')})`
const KINDS = new Map<Unit, string>(Object.entries(UNITS).map(([name, unit]) => [unit, name]))
/** The whole floor with a margin, in metres from its middle. */
const FLOOR_BOX = `${round(-PLATE.x - 2)} ${round(-PLATE.z - 2)} ${round(PLATE.x * 2 + 4)} ${round(PLATE.z * 2 + 4)}`

/** Which of the three kinds of home this is: `one`, `two` or `study`. */
export const kindOf = (unit: Unit) => KINDS.get(unit)!

/** The rectangle a home's rooms fill in its own plan, and whether the floor shows it mirrored. */
function frame({ unit, at }: Home) {
  const xs = unit.spaces.flatMap(({ rect }) => [rect[0], rect[2]])
  const zs = unit.spaces.flatMap(({ rect }) => [rect[1], rect[3]])
  return {
    x0: Math.min(...xs),
    x1: Math.max(...xs),
    z0: Math.min(...zs),
    z1: Math.max(...zs),
    flipped: mirrored(at),
  }
}

/** A wall as a plan draws it: the solid runs between its openings, and each opening's two ends. */
function pieces({ a, b, open = [] }: Wall) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  const along: Point = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
  const at = (far: number): Point => [round(a[0] + along[0] * far), round(a[1] + along[1] * far)]
  const gaps = [...open].sort((p, q) => p.at - q.at)
  const solid: [Point, Point][] = []
  let from = 0
  for (const gap of gaps) {
    if (gap.at > from) solid.push([at(from), at(gap.at)])
    from = gap.at + gap.w
  }
  if (from < length) solid.push([at(from), at(length)])
  return {
    along,
    solid,
    gaps: gaps.map((gap) => ({ ...gap, from: at(gap.at), to: at(gap.at + gap.w) })),
  }
}

function Walls({ unit, swings = false }: { unit: Unit; swings?: boolean }) {
  return unit.walls.map((wall) => {
    const { along, solid, gaps } = pieces(wall)
    return (
      <g
        className={wall.h ? 'plan__rail' : 'plan__wall'}
        key={`${wall.a}:${wall.b}`}
        strokeWidth={wall.t}
      >
        {solid.map(([from, to]) => (
          <line key={`${from}`} x1={from[0]} x2={to[0]} y1={from[1]} y2={to[1]} />
        ))}
        {gaps.map(({ kind, from, to, w, swing = 1 }) => {
          if (kind !== 'door') {
            return (
              <line
                className="plan__glass"
                key={`${from}`}
                x1={from[0]}
                x2={to[0]}
                y1={from[1]}
                y2={to[1]}
              />
            )
          }
          if (!swings) return null
          // The leaf stands open at a right angle to its wall, on the side it swings to.
          const out: Point = [-along[1] * swing, along[0] * swing]
          const leaf = [round(from[0] + out[0] * w), round(from[1] + out[1] * w)]
          const sweep = out[0] * along[1] - out[1] * along[0] > 0 ? 1 : 0
          return (
            <path
              className="plan__swing"
              d={`M${from.join(' ')}L${leaf.join(' ')}A${w} ${w} 0 0 ${sweep} ${to.join(' ')}`}
              key={`${from}`}
            />
          )
        })}
      </g>
    )
  })
}

function Rooms({ unit }: { unit: Unit }) {
  return unit.spaces.map(({ id, rect: [x0, z0, x1, z1], balcony }) => (
    <rect
      className="plan__room"
      data-open={Boolean(balcony)}
      height={round(z1 - z0)}
      key={id}
      width={round(x1 - x0)}
      x={x0}
      y={z0}
    />
  ))
}

function Slabs({ slabs, className }: { slabs: Slab[]; className: string }) {
  return slabs.map(({ rect: [x0, z0, x1, z1], at }) => (
    <rect
      className={className}
      height={round(z1 - z0)}
      key={`${matrix(at)}:${x0}:${z0}`}
      transform={matrix(at)}
      width={round(x1 - x0)}
      x={x0}
      y={z0}
    />
  ))
}

/** One floor of the tower: its thirteen homes, each a button, round the corridors and cores. */
export function FloorPlan({
  near,
  kind,
  onNear,
  onPick,
}: {
  /** The home pointed at, and the kind of home pointed at in the list beside the plan. */
  near: number | null
  kind: string | null
  onNear: (flat: number | null) => void
  onPick: (flat: number) => void
}) {
  return (
    <svg className="plan plan--floor" data-any={near !== null || kind !== null} viewBox={FLOOR_BOX}>
      <title>The floor's plan. Thirteen homes in two wings.</title>
      <Slabs className="plan__passage" slabs={PASSAGES} />
      <Slabs className="plan__core" slabs={[...LIFTS, ...STAIRS]} />
      {HOMES.map((home, flat) => {
        const { x0, x1, z0, z1 } = frame(home)
        const [x, z] = onFloor(home.at, (x0 + x1) / 2, (z0 + z1) / 2)
        return (
          <g
            aria-label={`Home ${home.no}, ${home.unit.beds}, ${home.unit.carpet.toFixed(1)} square metres. See its plan.`}
            className="plan__home"
            data-kind={kindOf(home.unit)}
            data-near={near === flat || kind === kindOf(home.unit)}
            key={home.no}
            onBlur={() => onNear(null)}
            onClick={() => onPick(flat)}
            onFocus={() => onNear(flat)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' && event.key !== ' ') return
              event.preventDefault()
              onPick(flat)
            }}
            onPointerEnter={() => onNear(flat)}
            onPointerLeave={() => onNear(null)}
            role="button"
            tabIndex={0}
          >
            <g transform={matrix(home.at)}>
              <Rooms unit={home.unit} />
              <Walls unit={home.unit} />
            </g>
            <circle className="plan__dot" cx={round(x)} cy={round(z)} r="1.5" />
            <text
              className="plan__no"
              transform={`scale(${1 / INK})`}
              x={round(x * INK)}
              y={round(z * INK)}
            >
              {home.no}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

/**
 * One home drawn the way its own plan is, outside wall at the top, with its rooms named.
 * Given `you`, it is the small map of a walk instead: walls only, and a mark to move.
 */
export function HomePlan({ home, you }: { home: Home; you?: Ref<SVGGElement> }) {
  const { unit } = home
  const { x0, x1, z0, z1, flipped } = frame(home)
  const across = (x: number) => round(flipped ? x0 + x1 - x : x)
  const edge = you ? 0.35 : 0.5
  return (
    <svg
      aria-hidden="true"
      className={you ? 'plan plan--map' : 'plan plan--home'}
      viewBox={`${round(x0 - edge)} ${round(z0 - edge)} ${round(x1 - x0 + edge * 2)} ${round(z1 - z0 + edge * 2)}`}
    >
      <g transform={flipped ? `matrix(-1 0 0 1 ${round(x0 + x1)} 0)` : undefined}>
        <Rooms unit={unit} />
        <Walls swings unit={unit} />
      </g>
      {you ? (
        <g className="plan__you" ref={you}>
          <path d="M0 0.95L-0.42 0.1H0.42Z" />
          <circle r="0.36" />
        </g>
      ) : (
        <g transform={`scale(${1 / INK})`}>
          {unit.rooms.map((room) => (
            <text
              className="plan__name"
              key={room.name}
              x={across(room.at[0]) * INK}
              y={round(room.at[1] * INK)}
            >
              {room.name}
              <tspan dy="1.25em" x={across(room.at[0]) * INK}>
                {room.area}
              </tspan>
            </text>
          ))}
        </g>
      )}
    </svg>
  )
}

/** Moves the walker's mark on a home's small map: a point of its own plan, and the way faced. */
export function mark(node: SVGGElement, home: Home, x: number, z: number, turn: number) {
  const { x0, x1, flipped } = frame(home)
  node.setAttribute(
    'transform',
    `translate(${round(flipped ? x0 + x1 - x : x)} ${round(z)}) rotate(${round(((flipped ? turn : -turn) * 180) / Math.PI)})`,
  )
}

/** The floor in small, with one home picked out: where on the floor that home is. */
export function KeyPlan({ flat }: { flat: number }) {
  return (
    <svg aria-hidden="true" className="plan plan--key" viewBox={FLOOR_BOX}>
      <Slabs className="plan__passage" slabs={PASSAGES} />
      {HOMES.map((home, index) => (
        <g data-on={index === flat} key={home.no} transform={matrix(home.at)}>
          <Rooms unit={home.unit} />
        </g>
      ))}
    </svg>
  )
}
