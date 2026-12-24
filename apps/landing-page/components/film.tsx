'use client'

import { useEffect, useRef, useState } from 'react'
import { Arrow } from './arrow'
import { CURTAIN, heroCut, ZOOM } from './hero-cut'
import type { HouseScene, Shot } from './house/scene'

const clamp = (value: number) => Math.min(Math.max(value, 0), 1)
const between = (value: number, from: number, to: number) => clamp((value - from) / (to - from))
const smooth = (value: number) => value * value * (3 - 2 * value)

type Point = { title: string; text: string; id?: string; at?: number }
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
    from: 0.07,
    to: 0.22,
    at: 0.15,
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
    from: 0.22,
    to: 0.4,
    at: 0.375,
    points: [
      { title: 'One drawing', text: 'The 3D home is built from your plan.' },
      { title: 'Every floor', text: 'Add a floor. Set the roof on top.' },
      { title: 'Any side', text: 'Drag to turn the home and look in.' },
    ],
  },
  {
    id: 'furnish',
    name: 'Furnish',
    line: 'Place each piece at its real size.',
    from: 0.4,
    to: 0.545,
    at: 0.5,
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
    from: 0.545,
    to: 0.74,
    at: 0.63,
    points: [
      { title: 'Eye level', text: 'See each room the way your client will.' },
      { title: 'Before you decide', text: 'Walk past the sofa. Check that it fits.' },
    ],
  },
  {
    id: 'light',
    name: 'Light',
    line: 'See the home at any hour.',
    from: 0.74,
    to: 0.915,
    at: 0.785,
    points: [
      { title: 'Day', text: 'Soft daylight, long clear shadows.', id: 'day', at: 0.785 },
      { title: 'Dusk', text: 'Low warm sun with lamps coming on.', id: 'dusk', at: 0.845 },
      { title: 'Night', text: 'Every lamp on, blue outside.', id: 'night', at: 0.905 },
    ],
  },
  {
    id: 'share',
    name: 'Share',
    line: 'A sheet for site. A view for your client.',
    from: 0.915,
    to: 1,
    at: 0.985,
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
const OPENING = 3400
/** The stretch of scroll, in pixels, that the photoreal footage takes after the film. */
const REAL = 2400
const FRAMES = 61
const frameUrl = (index: number) => `/media/house/${String(index + 1).padStart(3, '0')}.webp`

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
 * The opening. The hero is the plan as a blueprint. Behind the sheet that rises over it the
 * plan becomes the finished house, which is seen through the headline's letters; the car
 * arrives as the reader comes through them, and the house is then taken back down to its plan.
 */
function openingShot(k: number): Shot {
  const built = k < CURTAIN[1] ? 0 : 1
  return {
    blueprint: 1 - built,
    raise: built * (1 - smooth(between(k, 0.82, 0.95))),
    turn: built * 16 * (1 - smooth(between(k, ZOOM[0], 0.7))),
    inside: 0,
    walk: 0.74,
    light: 0,
    lift: 0,
    top: built * (1 - smooth(between(k, 0.72, 0.84))),
    site: built * (1 - smooth(between(k, 0.74, 0.88))),
    drive: built * between(k, ZOOM[0] + 0.03, 0.68),
  }
}

/** The film itself: what the home is doing at each point of the scroll. */
function shotAt(at: number): Shot {
  return {
    blueprint: 0,
    raise: smooth(between(at, 0.2, 0.3)),
    // Indoors nobody sees the home outside, so it comes back out at a fresh corner.
    turn: at < 0.65 ? -22 * between(at, 0.3, 0.545) : 12 - 26 * between(at, 0.77, 0.915),
    inside: smooth(between(at, 0.545, 0.6)) - smooth(between(at, 0.7, 0.75)),
    // Round the loop from the sofa, past the dining table, to the kitchen.
    walk: 0.74 + 0.4 * between(at, 0.585, 0.715),
    light: between(at, 0.795, 0.835) + between(at, 0.855, 0.895),
    lift: smooth(between(at, 0.915, 0.975)),
    // On as the home is raised, off to furnish it, on again for the finished house.
    top:
      smooth(between(at, 0.305, 0.365)) -
      smooth(between(at, 0.4, 0.455)) +
      smooth(between(at, 0.715, 0.765)),
    site: smooth(between(at, 0.715, 0.77)),
    drive: between(at, 0.74, 0.8),
  }
}

/**
 * Where the home sits on the stage through the film: progress, then centre x, centre y,
 * height and widest reach, each as a part of the stage. The whole plan, the model, in on
 * the living room, the model again, then from above. The hero is close on the drawing.
 */
type Box = readonly [at: number, x: number, y: number, height: number, reach: number]
type Place = readonly [x: number, y: number, height: number, reach: number]
const HERO_WIDE: Place = [0.6, 0.8, 2, 3.4]
const HERO_TALL: Place = [0.5, 0.78, 1.5, 3.4]
const WIDE: Box[] = [
  [0, 0.5, 0.61, 0.6, 0.92],
  [0.2, 0.5, 0.61, 0.6, 0.92],
  [0.3, 0.5, 0.68, 0.58, 0.86],
  [0.4, 0.5, 0.68, 0.58, 0.86],
  [0.46, 0.5, 0.63, 0.84, 1.2],
  [0.58, 0.5, 0.63, 0.84, 1.2],
  [0.72, 0.5, 0.62, 0.74, 1.04],
  [0.9, 0.5, 0.62, 0.74, 1.04],
  [0.97, 0.5, 0.6, 0.74, 1.04],
  [1, 0.5, 0.6, 0.74, 1.04],
]
const TALL: Box[] = [
  [0, 0.5, 0.63, 0.5, 0.96],
  [0.2, 0.5, 0.63, 0.5, 0.96],
  [0.3, 0.5, 0.68, 0.46, 0.92],
  [0.4, 0.5, 0.68, 0.46, 0.92],
  [0.46, 0.5, 0.66, 0.7, 1.5],
  [0.58, 0.5, 0.66, 0.7, 1.5],
  [0.72, 0.5, 0.66, 0.6, 1.5],
  [0.9, 0.5, 0.66, 0.6, 1.5],
  [0.97, 0.5, 0.62, 0.6, 1.3],
  [1, 0.5, 0.62, 0.6, 1.3],
]
const BOX_ASPECT = 804 / 687.5
const SETTLED = 0.5
/** A moment of the film at which the finished house stands in its garden. */
const HOUSE = 0.8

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

/**
 * The opening's own boxes: close on the blueprint for the hero; then, once the sheet hides
 * the change, the house set low so the sky is in the letters; the house; and the plan.
 */
function openingBoxes(boxes: Box[], hero: Place): Box[] {
  const [, ...plan] = boxes[0]!
  const [x, y, height, reach] = boxAt(HOUSE, boxes)
  const low: Place = [x, y + 0.3, height * 2.3, reach * 2.3]
  return [
    [0, ...hero],
    [CURTAIN[1] - 0.004, ...hero],
    [CURTAIN[1], ...low],
    [ZOOM[0], ...low],
    [ZOOM[1], x, y, height, reach],
    [0.74, x, y, height, reach],
    [0.97, ...plan],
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
  const cut = useRef<HTMLDivElement>(null)
  const sheet = useRef<HTMLCanvasElement>(null)
  // null while the model loads, false where there is no WebGL to draw it.
  const [live, setLive] = useState<boolean | null>(null)
  // The words on show: -1 is the hero, -3 the opening after it, a chapter's number, the number
  // after the last for the epilogue, or -2 between two.
  const [shown, setShown] = useState(-1)
  const [step, setStep] = useState(-1)
  const [hour, setHour] = useState(0)
  const [dark, setDark] = useState(true)

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    let scene: HouseScene | null = null
    let drawable = true
    let gone = false
    const opening =
      cut.current && stage.current && sheet.current
        ? heroCut({ root: cut.current, stage: stage.current, sheet: sheet.current, reduced })
        : null

    // How far the page has scrolled into the film, and how far the film has got as it eases after it.
    let wanted = 0
    let reached = 0
    let frameId = 0
    let last = 0
    let primed = false

    // The footage: its frames as they arrive, and which of them is on the canvas.
    const pen = real.current?.getContext('2d') ?? null
    const reel: HTMLImageElement[] = []
    const ready: boolean[] = []
    let rolled = false
    let painted = -1
    const load = (index: number) => {
      if (reel[index]) return
      const image = new Image()
      reel[index] = image
      image.src = frameUrl(index)
      image.decode().then(
        () => {
          if (gone) return
          ready[index] = true
          play()
        },
        () => {},
      )
    }

    const draw = () => {
      const view = stage.current
      if (!track.current || !view || !frame.current) return
      const span = track.current.offsetHeight - view.clientHeight - OPENING - REAL
      let before = clamp(reached / OPENING)
      let at = clamp((reached - OPENING) / span)
      let after = clamp((reached - OPENING - span) / REAL)
      if (reduced.matches) {
        // The hero, the sheet at rest, the house, then the plan.
        before = before < 0.08 ? 0 : before < 0.3 ? 0.28 : before < 0.85 ? 0.66 : 1
        at = STOPS.reduce((last, stop) => (stop.at <= at + 0.002 ? stop.at : last), 0)
        // One cut to the footage's last frame.
        after = after > RENDER.from ? 1 : 0
      }
      const started = before >= 1
      const shot = started ? shotAt(at) : openingShot(before)
      opening?.seek(before)

      const width = view.clientWidth
      const height = view.clientHeight
      const tall = width < 861 || width < height
      const boxes = tall ? TALL : WIDE
      // Without the model the still picture stays put, as the settled home.
      const [x, y, high, reach] = !drawable
        ? boxAt(SETTLED, boxes)
        : started
          ? boxAt(at, boxes)
          : boxAt(before, openingBoxes(boxes, tall ? HERO_TALL : HERO_WIDE))
      const h = Math.min(high * height, (reach * width) / BOX_ASPECT)
      const w = h * BOX_ASPECT
      Object.assign(frame.current.style, {
        left: `${x * width - w / 2}px`,
        top: `${y * height - h / 2}px`,
        width: `${w}px`,
        height: `${h}px`,
      })
      scene?.setShot(shot)

      const veil = smooth(between(after, 0, 0.18))
      const cel = Math.round(between(after, 0.06, 1) * (FRAMES - 1))
      if (at > 0.55) {
        if (reduced.matches) load(FRAMES - 1)
        else if (!rolled) {
          rolled = true
          load(cel)
          for (let index = 0; index < FRAMES; index += 1) load(index)
        }
      }
      if (veil > 0 && real.current && pen) {
        let have = cel
        while (have >= 0 && !ready[have]) have -= 1
        const ratio = Math.min(window.devicePixelRatio || 1, 2)
        const across = Math.round(width * ratio)
        const down = Math.round(height * ratio)
        const sized = real.current.width === across && real.current.height === down
        if (have >= 0 && !(sized && have === painted)) {
          if (!sized) {
            real.current.width = across
            real.current.height = down
          }
          const image = reel[have]!
          const cover = Math.max(across / image.naturalWidth, down / image.naturalHeight)
          const iw = image.naturalWidth * cover
          const ih = image.naturalHeight * cover
          pen.imageSmoothingQuality = 'high'
          pen.drawImage(image, (across - iw) / 2, (down - ih) / 2, iw, ih)
          painted = have
        }
      }

      view.style.setProperty('--leave', String(between(before, CURTAIN[0], CURTAIN[1])))
      view.style.setProperty('--inside', String(drawable ? shot.inside : 0))
      view.style.setProperty('--site', String(drawable && started ? shot.site : 0))
      view.style.setProperty('--footage', String(veil))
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
        before < CURTAIN[1]
          ? -1
          : !started
            ? -3
            : after > RENDER.from
              ? CHAPTERS.length
              : settled && after < 0.02
                ? owner
                : -2,
      )
      setHour(Math.round(shot.light))
      // The words on the footage are white on Night, whatever the model under it is doing.
      setDark(veil > 0.5 || (drawable && (before < ZOOM[1] || shot.light > 1.4)))
    }

    const tick = (time: number) => {
      frameId = 0
      const gap = wanted - reached
      // The first frame, and anyone who asked for less motion, goes straight there.
      const settle = !primed || reduced.matches || Math.abs(gap) < 0.4
      reached = settle ? wanted : reached + gap * (1 - Math.exp(-Math.min(time - last, 50) * 0.011))
      last = time
      primed = true
      draw()
      if (!settle) frameId = requestAnimationFrame(tick)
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
        })
      } catch {
        // No WebGL here. The still picture stands in and the page reads the same.
        drawable = false
        setLive(false)
      }
      play()
    })

    const resize = () => {
      opening?.fit()
      play()
    }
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
      scene?.dispose()
    }
  }, [])

  const last = CHAPTERS.length - 1
  return (
    <div
      className="film"
      ref={track}
      style={{ '--opening': `${OPENING}px`, '--real': `${REAL}px` } as React.CSSProperties}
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
        <canvas
          aria-label="Palm Grove, a house of two floors. It starts as a floor plan, stands up in 3D with its upper floor and roof, and is then shown in its garden by day, at dusk and at night, with a car on the forecourt. Drag or use the left and right arrow keys to turn it."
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
            <a className="button button--white" href={waitlist}>
              Join the waitlist
              <Arrow tone="night" />
            </a>
            <a className="button button--line" href="#draw">
              Explore the plan
              <Arrow down tone={dark ? 'white' : 'night'} />
            </a>
          </div>
        </div>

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
                      <strong>{point.title}</strong>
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

        <p className="sr-only">Experience the impossible.</p>
        <div aria-hidden="true" className="film__cut" data-gone="true" ref={cut}>
          <canvas ref={sheet} />
          <div className="wrap film__meta">
            <span>Draw to scale. Walk it in 3D.</span>
            <span>In your browser.</span>
            <span>
              Scroll to step in
              <Arrow down tone="white" />
            </span>
          </div>
        </div>
        <noscript>
          <style>{'.film__cut{display:none}'}</style>
        </noscript>
      </div>
    </div>
  )
}
