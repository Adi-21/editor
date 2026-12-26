'use client'

import { useEffect, useRef, useState } from 'react'
import { Arrow } from './arrow'
import { HeroDock, type Mode } from './hero-dock'
import { SERVICES } from './house/layout'
import type { HouseScene, Shot } from './house/scene'
import { offerHouse } from './house/stage'
import { reel } from './reel'

const clamp = (value: number) => Math.min(Math.max(value, 0), 1)
const between = (value: number, from: number, to: number) => clamp((value - from) / (to - from))
const smooth = (value: number) => value * value * (3 - 2 * value)

type Point = { title: string; text: string; id?: string; at?: number; inks?: string[] }
type Chapter = {
  id: string
  name: string
  line: string
  /** The stretch of the scroll this chapter owns, as parts of the whole film. */
  from: number
  to: number
  /** Where its link lands: the moment the picture has settled. */
  at: number
  points: Point[]
}

const CHAPTERS: Chapter[] = [
  {
    id: 'draw',
    name: 'Draw',
    line: 'Set every wall to scale.',
    from: 0.061,
    to: 0.1925,
    at: 0.131,
    points: [
      { title: 'Walls', text: 'Set each length as you draw.' },
      { title: 'Doors and windows', text: 'Place them on any wall.' },
      { title: 'Dimensions', text: 'Lengths and room areas are worked out for you.' },
    ],
  },
  {
    id: 'raise',
    name: 'Raise',
    line: 'Stand the plan up in 3D.',
    from: 0.1925,
    to: 0.35,
    at: 0.328,
    points: [
      { title: 'One drawing', text: 'The 3D home is built from your plan.' },
      { title: 'Every floor', text: 'Add a floor. Set the roof on top.' },
      { title: 'Any side', text: 'Drag to turn the home and look in.' },
    ],
  },
  {
    id: 'connect',
    name: 'Connect',
    line: 'Run power and water behind the walls.',
    from: 0.35,
    to: 0.475,
    at: 0.455,
    points: [
      {
        title: 'Power',
        text: 'Every light, switch and socket on its circuit.',
        inks: [SERVICES.power.ink],
      },
      {
        title: 'Water',
        text: 'Hot and cold lines to each tap.',
        inks: [SERVICES.cold.ink, SERVICES.hot.ink],
      },
      {
        title: 'Drainage',
        text: 'Every waste run out to the main drain.',
        inks: [SERVICES.drain.ink],
      },
    ],
  },
  {
    id: 'furnish',
    name: 'Furnish',
    line: 'Place each piece at its real size.',
    from: 0.475,
    to: 0.602,
    at: 0.5625,
    points: [
      { title: 'Width and depth', text: 'Every piece is sized in metres.' },
      { title: 'Fabric', text: 'Try a colour before you choose.' },
      { title: 'Swap', text: 'Change one piece and keep the room.' },
    ],
  },
  {
    id: 'walk',
    name: 'Walk',
    line: 'Go from room to room at eye level.',
    from: 0.602,
    to: 0.7725,
    at: 0.676,
    points: [
      { title: 'Eye level', text: 'See each room the way your client will.' },
      { title: 'Before you decide', text: 'Walk past the sofa. Check that it fits.' },
    ],
  },
  {
    id: 'light',
    name: 'Light',
    line: 'See the home at any hour.',
    from: 0.7725,
    to: 0.9256,
    at: 0.812,
    points: [
      { title: 'Day', text: 'Soft daylight, long clear shadows.', id: 'day', at: 0.812 },
      { title: 'Dusk', text: 'Low warm sun with lamps coming on.', id: 'dusk', at: 0.8645 },
      { title: 'Night', text: 'Every lamp on, blue outside.', id: 'night', at: 0.917 },
    ],
  },
  {
    id: 'share',
    name: 'Share',
    line: 'A sheet for site. A view for your client.',
    from: 0.9256,
    to: 1,
    at: 0.987,
    points: [],
  },
]

/** Every place a link can land. With reduced motion the film cuts between these instead of gliding. */
const STOPS = [
  { id: 'top', at: 0 },
  ...CHAPTERS.flatMap((chapter) => [
    { id: chapter.id, at: chapter.at },
    ...chapter.points.flatMap((point) => (point.id ? [{ id: point.id, at: point.at ?? 0 }] : [])),
  ]),
]

/** The stretch of scroll, in pixels, that the opening takes before the film starts. */
const OPENING = 2500
/** The stretch of scroll, in pixels, that the photoreal footage takes after the film. */
const REAL = 2400
/** The stretch after that, in which the tower comes up through the last picture: --dissolve in the CSS. */
const TAIL = 900
/** How long the hero takes from one way of seeing the home to the next, in milliseconds. */
const CHANGE = 1500
/** How fast the hero walks round the rooms, in laps a second. */
const STROLL = 0.022
const FRAMES = 61
/** Windows this narrow for their height see only the middle of the footage, so they fetch only that. */
const NARROW = 0.7
const frameUrl = (folder: string) => (index: number) =>
  `/media/${folder}/${String(index + 1).padStart(3, '0')}.webp`

/**
 * The epilogue: the same house as photoreal footage, played frame by frame by the scroll.
 * Its numbers are parts of its own stretch of scroll, not of the film.
 */
const RENDER = {
  id: 'render',
  name: 'Render',
  line: 'The same house, as a photoreal film.',
  from: 0.1,
  at: 0.7,
}

/**
 * The opening, as parts of its own scroll. The hero is the finished house beside the words,
 * or its plan, or the rooms inside, whichever the visitor chose. As the words rise away it
 * comes back to the house, which moves to the middle while the car arrives, and the house is
 * then taken back down to its plan.
 */
const LEAVE = [0, 0.3] as const
const RETURN = [0.02, 0.34] as const
const MOVE = [0.02, 0.5] as const

/** `mode` runs from -1, the plan, through 0, the house, to 1, inside it. */
function openingShot(k: number, mode: number, lap: number): Shot {
  const plan = Math.max(-mode, 0)
  const inside = smooth(Math.max(mode, 0))
  return {
    raise: (1 - smooth(between(plan, 0.4, 1))) * (1 - smooth(between(k, 0.755, 0.932))),
    // Only a little: more, and what is near slides right while the house goes left.
    turn: 5 * (1 - smooth(between(k, MOVE[0], MOVE[1]))),
    inside,
    walk: inside > 0 ? lap : 0.74,
    light: 0,
    lift: 0,
    top: (1 - smooth(between(plan, 0, 0.45))) * (1 - smooth(between(k, 0.619, 0.782))),
    site: (1 - smooth(between(plan, 0.08, 0.6))) * (1 - smooth(between(k, 0.646, 0.837))),
    // The car is the last to stop, so the camera never carries it backwards.
    drive: between(k, 0.12, 0.56),
    aside: 1 - smooth(between(k, RETURN[0], RETURN[1])),
    wire: 0,
    drawn: 1,
  }
}

/** The film itself: what the home is doing at each point of the scroll. */
function shotAt(at: number): Shot {
  return {
    raise: smooth(between(at, 0.175, 0.2625)),
    // Indoors nobody sees the home outside, so it comes back out at a fresh corner.
    turn: at < 0.6937 ? -22 * between(at, 0.2625, 0.6019) : 12 - 26 * between(at, 0.7988, 0.9256),
    inside: smooth(between(at, 0.6019, 0.65)) - smooth(between(at, 0.7375, 0.7813)),
    // Round the loop from the sofa, past the dining table, to the kitchen.
    walk: 0.74 + 0.4 * between(at, 0.6369, 0.7506),
    light: between(at, 0.8206, 0.8556) + between(at, 0.8731, 0.9081),
    lift: smooth(between(at, 0.9256, 0.9781)),
    // On as the home is raised, off to furnish it, on again for the finished house.
    top:
      smooth(between(at, 0.2669, 0.3194)) -
      smooth(between(at, 0.475, 0.5231)) +
      smooth(between(at, 0.7506, 0.7944)),
    site: smooth(between(at, 0.7506, 0.7988)),
    drive: between(at, 0.7725, 0.825),
    aside: 0,
    // Run in through the chapter, and drawn back just before the roof comes off.
    wire: between(at, 0.356, 0.452) - between(at, 0.459, 0.473),
    drawn: 1,
  }
}

/**
 * Where the home sits on the stage through the film: progress, then centre x, centre y,
 * height and widest reach, each as a part of the stage. The whole plan, the model, in on
 * the living room, the model again, then from above. The hero stands it clear of the words.
 */
type Box = readonly [at: number, x: number, y: number, height: number, reach: number]
type Place = readonly [x: number, y: number, height: number, reach: number]
const HERO = {
  wide: { house: [0.665, 0.62, 0.92, 0.56], plan: [0.72, 0.5, 0.66, 0.5] },
  tall: { house: [0.46, 0.72, 0.56, 1.3], plan: [0.5, 0.69, 0.42, 0.94] },
} satisfies Record<string, { house: Place; plan: Place }>
const WIDE: Box[] = [
  [0, 0.5, 0.61, 0.6, 0.92],
  [0.175, 0.5, 0.61, 0.6, 0.92],
  [0.2625, 0.5, 0.68, 0.58, 0.86],
  [0.475, 0.5, 0.68, 0.58, 0.86],
  [0.5275, 0.5, 0.63, 0.84, 1.2],
  [0.6325, 0.5, 0.63, 0.84, 1.2],
  [0.755, 0.5, 0.62, 0.74, 1.04],
  [0.9125, 0.5, 0.62, 0.74, 1.04],
  [0.9738, 0.5, 0.6, 0.74, 1.04],
  [1, 0.5, 0.6, 0.74, 1.04],
]
const TALL: Box[] = [
  [0, 0.5, 0.63, 0.5, 0.96],
  [0.175, 0.5, 0.63, 0.5, 0.96],
  [0.2625, 0.5, 0.68, 0.46, 0.92],
  [0.475, 0.5, 0.68, 0.46, 0.92],
  [0.5275, 0.5, 0.66, 0.7, 1.5],
  [0.6325, 0.5, 0.66, 0.7, 1.5],
  [0.755, 0.5, 0.66, 0.6, 1.5],
  [0.9125, 0.5, 0.66, 0.6, 1.5],
  [0.9738, 0.5, 0.62, 0.6, 1.3],
  [1, 0.5, 0.62, 0.6, 1.3],
]
const BOX_ASPECT = 804 / 687.5
const SETTLED = 0.5625
/** A moment of the film at which the finished house stands in its garden. */
const HOUSE = 0.825

function boxAt(at: number, boxes: Box[]) {
  const next = Math.max(
    1,
    boxes.findIndex((box) => box[0] >= at),
  )
  const a = boxes[next - 1]!
  const b = boxes[next]!
  const k = smooth(between(at, a[0], b[0]))
  return [1, 2, 3, 4].map((i) => a[i]! + (b[i]! - a[i]!) * k) as [number, number, number, number]
}

/** The opening's own boxes: beside the hero's words, then in the middle, then the plan. */
function openingBoxes(boxes: Box[], hero: Place): Box[] {
  const [, ...plan] = boxes[0]!
  const house = boxAt(HOUSE, boxes)
  return [
    [0, ...hero],
    [MOVE[0], ...hero],
    [MOVE[1], ...house],
    [0.646, ...house],
    [0.959, ...plan],
    [1, ...plan],
  ]
}

export function Film({ waitlist }: { waitlist: string }) {
  const track = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const real = useRef<HTMLCanvasElement>(null)
  const fills = useRef<(HTMLAnchorElement | null)[]>([])
  const choose = useRef<(mode: Mode) => void>(() => {})
  // null while the model loads, false where there is no WebGL to draw it.
  const [live, setLive] = useState<boolean | null>(null)
  // The words on show: -1 is the hero, -3 the opening after it or the tower coming through it, a chapter's number, the number
  // after the last for the epilogue, or -2 between two.
  const [shown, setShown] = useState(-1)
  const [step, setStep] = useState(-1)
  const [hour, setHour] = useState(0)
  const [dark, setDark] = useState(false)
  const [mode, setMode] = useState<Mode>(0)

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    let scene: HouseScene | null = null
    let drawable = true
    let gone = false

    // How far the page has scrolled into the film, and how far the film has got as it eases after it.
    let wanted = 0
    let reached = 0
    let frameId = 0
    let last = 0
    let primed = false

    let tall = false
    const load = () => reel(frameUrl(tall ? 'house-tall' : 'house'), FRAMES, () => play())
    let footage = load()

    // The hero: the way of seeing the home that was chosen, how far the view has got towards
    // it, and how far round the rooms the walk is.
    let goal: Mode = 0
    let view = 0
    let lap = 0.79
    const seen = (before: number) => view * (1 - smooth(between(before, RETURN[0], RETURN[1])))
    const heroPlace = ({ house, plan }: { house: Place; plan: Place }, mode: number): Place => {
      const k = smooth(Math.max(-mode, 0))
      return [0, 1, 2, 3].map((i) => house[i]! + (plan[i]! - house[i]!) * k) as unknown as Place
    }

    // Measured when the window changes, not on every frame, so scrolling never waits for layout.
    let width = 0
    let height = 0
    let span = 1
    const measure = () => {
      if (!track.current || !stage.current) return
      width = stage.current.clientWidth
      height = stage.current.clientHeight
      span = track.current.offsetHeight - height - OPENING - REAL - TAIL
      if (tall === width / height < NARROW) return
      tall = !tall
      footage.close()
      footage = load()
    }

    const draw = () => {
      const root = stage.current
      if (!root || !frame.current || !width) return
      let before = clamp(reached / OPENING)
      let at = clamp((reached - OPENING) / span)
      let after = clamp((reached - OPENING - span) / REAL)
      if (reduced.matches) {
        // The hero, the house, then the plan.
        before = before < 0.08 ? 0 : before < 0.8 ? 0.56 : 1
        at = STOPS.reduce((last, stop) => (stop.at <= at + 0.002 ? stop.at : last), 0)
        // One cut to the footage's last frame.
        after = after > RENDER.from ? 1 : 0
      }
      const started = before >= 1
      const shot = started ? shotAt(at) : openingShot(before, seen(before), lap)

      const tall = width < 861 || width < height
      const boxes = tall ? TALL : WIDE
      // Without the model the still picture stays put, as the settled home.
      const [x, y, high, reach] =
        !drawable && started
          ? boxAt(SETTLED, boxes)
          : started
            ? boxAt(at, boxes)
            : boxAt(
                before,
                openingBoxes(boxes, heroPlace(tall ? HERO.tall : HERO.wide, seen(before))),
              )
      const h = Math.min(high * height, (reach * width) / BOX_ASPECT)
      const w = h * BOX_ASPECT
      Object.assign(frame.current.style, {
        left: `${x * width - w / 2}px`,
        top: `${y * height - h / 2}px`,
        width: `${w}px`,
        height: `${h}px`,
      })
      scene?.setShot(shot)
      scene?.cover(after > 0.2)

      const veil = smooth(between(after, 0, 0.18))
      const cel = between(after, 0.06, 1) * (FRAMES - 1)
      if (at > 0.7375) footage.seek(cel)
      // At rest it is one whole picture: a blend of two doubles whatever moved between them.
      const still = reached === wanted ? Math.round(cel) : cel
      if (veil > 0 && real.current) footage.paint(real.current, still, width, height)

      root.style.setProperty('--leave', String(between(before, LEAVE[0], LEAVE[1])))
      root.style.setProperty('--inside', String(drawable ? shot.inside : 0))
      root.style.setProperty('--site', String(drawable && started ? shot.site : 0))
      root.style.setProperty('--footage', String(veil))
      CHAPTERS.forEach((chapter, index) => {
        fills.current[index]?.style.setProperty(
          '--fill',
          String(between(at, chapter.from, chapter.to)),
        )
      })
      fills.current[CHAPTERS.length]?.style.setProperty('--fill', String(after))
      const owner = CHAPTERS.findIndex((chapter) => at >= chapter.from && at <= chapter.to)
      const chapter = CHAPTERS[owner]
      const settled =
        chapter && at >= chapter.from + 0.015 && (chapter.to === 1 || at < chapter.to - 0.01)
      setStep(after > 0 ? CHAPTERS.length : owner)
      setShown(
        before < LEAVE[1]
          ? -1
          : !started || reached > OPENING + span + REAL + TAIL * 0.04
            ? -3
            : after > RENDER.from
              ? CHAPTERS.length
              : settled && after < 0.02
                ? owner
                : -2,
      )
      setHour(Math.round(shot.light))
      // The words on the footage are white on Night, whatever the model under it is doing.
      setDark(veil > 0.5 || (drawable && shot.light > 1.4))
    }

    const tick = (time: number) => {
      frameId = 0
      const gap = wanted - reached
      // The first frame, and anyone who asked for less motion, goes straight there.
      const settle = !primed || reduced.matches || Math.abs(gap) < 0.4
      reached = settle ? wanted : reached + gap * (1 - Math.exp(-Math.min(time - last, 50) * 0.011))
      // In the hero the view changes, and the walk goes on, with nobody scrolling.
      const hero = reached < OPENING * LEAVE[1]
      if (view !== goal) {
        const step = reduced.matches ? 2 : Math.min(time - last, 50) / CHANGE
        view = view < goal ? Math.min(goal, view + step) : Math.max(goal, view - step)
      }
      const strolling = hero && view > 0 && goal === 1 && !reduced.matches
      if (strolling) lap += (Math.min(time - last, 50) / 1000) * STROLL
      last = time
      primed = true
      draw()
      if (!settle || view !== goal || strolling) frameId = requestAnimationFrame(tick)
    }
    const play = () => {
      wanted = -(track.current?.getBoundingClientRect().top ?? 0)
      if (frameId) return
      last = performance.now()
      frameId = requestAnimationFrame(tick)
    }

    import('./house/scene').then(({ HouseScene }) => {
      if (gone || !canvas.current || !frame.current) return
      try {
        scene = new HouseScene({
          canvas: canvas.current,
          frame: frame.current,
          onReady: () => setLive(true),
          onWarm: () => {
            window.dispatchEvent(new Event('metasiti:ready'))
            offerHouse(scene)
          },
        })
      } catch {
        // No WebGL here. The still picture stands in and the page reads the same.
        drawable = false
        setLive(false)
      }
      play()
    })

    choose.current = (next) => {
      goal = next
      setMode(next)
      play()
    }
    const resize = () => {
      measure()
      play()
    }
    measure()
    play()
    window.addEventListener('scroll', play, { passive: true })
    window.addEventListener('resize', resize)
    reduced.addEventListener('change', play)
    return () => {
      gone = true
      cancelAnimationFrame(frameId)
      window.removeEventListener('scroll', play)
      window.removeEventListener('resize', resize)
      reduced.removeEventListener('change', play)
      offerHouse(null)
      scene?.dispose()
      footage.close()
    }
  }, [])

  const last = CHAPTERS.length - 1
  return (
    <div
      className="film"
      ref={track}
      style={
        {
          '--opening': `${OPENING}px`,
          '--real': `${REAL}px`,
          '--tail': `${TAIL}px`,
        } as React.CSSProperties
      }
    >
      {STOPS.map((stop) => (
        <span
          className="film__mark"
          id={stop.id}
          key={stop.id}
          style={(stop.id === 'top' ? { top: 0 } : { '--at': stop.at }) as React.CSSProperties}
        />
      ))}
      <span
        className="film__mark"
        id={RENDER.id}
        style={{ '--at': 1, '--after': RENDER.at } as React.CSSProperties}
      />
      <div className="film__stage" data-dark={dark} data-live={String(live)} ref={stage}>
        {live !== false && (
          <picture className="film__poster" data-on={shown === -1}>
            <source media="(max-aspect-ratio: 4/5)" srcSet="/img/hero-tall.webp" />
            <img alt="" fetchPriority="high" src="/img/hero-wide.webp" />
          </picture>
        )}
        <canvas
          aria-label="Palm Grove, a house of two floors. It starts as the finished house, goes back to its floor plan, stands up in 3D with its upper floor and roof, and is then shown in its garden by day, at dusk and at night, with a car on the forecourt. Drag or use the left and right arrow keys to turn it."
          className="film__canvas"
          ref={canvas}
          role="img"
          tabIndex={live ? 0 : -1}
        />
        <div className="film__frame" ref={frame}>
          {live === false && (
            <img
              alt="Palm Grove in 3D."
              height={1437}
              src="/img/hero-palm-grove.png"
              width={1680}
            />
          )}
        </div>
        <div aria-hidden="true" className="film__scrim" />
        <div aria-hidden="true" className="film__real" data-on={shown === CHAPTERS.length}>
          <canvas ref={real} />
        </div>

        <div aria-hidden="true" className="film__mist" data-on={shown === -1} />
        <div className="wrap film__hero" data-on={shown === -1}>
          <h1>
            <span className="line">
              <span>Draw the plan.</span>
            </span>{' '}
            <span className="line">
              <span>Walk the home.</span>
            </span>
          </h1>
          <p className="lead">
            Draw to scale in your browser. Switch to 3D and walk through the home with your client.
          </p>
          <div className="film__actions">
            <a className="button button--walnut" href={waitlist}>
              Join the waitlist
              <Arrow on="walnut" />
            </a>
            <a className="button button--line" href="#draw">
              Explore the plan
              <Arrow down on="white" />
            </a>
          </div>
        </div>

        {live && (
          <div className="wrap film__dock" data-on={shown === -1}>
            <HeroDock mode={mode} onMode={(next) => choose.current(next)} />
          </div>
        )}

        {CHAPTERS.slice(0, last).map((chapter, index) => (
          <section className="wrap film__chapter" data-on={shown === index} key={chapter.id}>
            <h2>
              <span className="film__name">{chapter.name}.</span>{' '}
              <span className="film__line">{chapter.line}</span>
            </h2>
            <ul className="film__points" data-count={chapter.points.length}>
              {chapter.points.map((point, at) => (
                <li data-dim={Boolean(point.id) && hour !== at} key={point.title}>
                  {point.id ? (
                    <a aria-current={hour === at ? 'true' : undefined} href={`#${point.id}`}>
                      <strong>{point.title}</strong>
                      <span>{point.text}</span>
                    </a>
                  ) : (
                    <>
                      <strong>
                        {point.inks?.map((ink) => (
                          <i
                            aria-hidden="true"
                            className="film__ink"
                            key={ink}
                            style={{ background: ink }}
                          />
                        ))}
                        {point.title}
                      </strong>
                      <span>{point.text}</span>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}

        {[CHAPTERS[last]!, RENDER].map((words, index) => (
          <section className="wrap film__finale" data-on={shown === last + index} key={words.id}>
            <h2>
              <span className="film__name">{words.name}.</span>{' '}
              <span className="film__line">{words.line}</span>
            </h2>
          </section>
        ))}

        <nav aria-label="Chapters" className="wrap film__bar" data-on={shown === -2 || shown > -1}>
          <ol>
            {[...CHAPTERS, RENDER].map((chapter, index) => (
              <li key={chapter.id}>
                <a
                  aria-current={step === index ? 'step' : undefined}
                  href={`#${chapter.id}`}
                  ref={(node) => {
                    fills.current[index] = node
                  }}
                >
                  <i aria-hidden="true" />
                  <span>{chapter.name}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>
      </div>
    </div>
  )
}
