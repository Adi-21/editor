'use client'

import { type PointerEvent as ReactPointerEvent, useEffect, useRef, useState } from 'react'
import { Arrow } from './arrow'
import { FIRST_FLOOR, FLOORS } from './tower/floors'
import { band, beside, PHOTO } from './tower/photo'
import { FloorPlan, HomePlan, KeyPlan, mark } from './tower/plans'
import { HOMES } from './tower/plate'
import type { Steer, TowerHover, TowerScene, TowerState } from './tower/scene'
import { clear, UNITS } from './tower/units'
import { Walkthrough } from './walkthrough'

/** The four steps in: the tower's photograph, one floor's plan, one home's plan, that home in 3D. */
type View = 'tower' | 'floor' | 'home' | 'model'
type Way = { label: string; turn: number; off?: boolean; go: () => void }

const START: TowerState = { mode: 'outside', floor: 18, flat: 0, walking: false, room: -1 }
const LAST_FLOOR = FIRST_FLOOR + FLOORS - 1
const STILL: Steer = { ahead: 0, aside: 0, turn: 0 }
const BANDS = Array.from({ length: FLOORS }, (_, index) => ({
  level: index + 1,
  points: band(index + 1),
}))
const KINDS = Object.entries(UNITS).map(([kind, unit]) => ({
  kind,
  unit,
  count: HOMES.filter((home) => home.unit === unit).length,
}))
/** The scene counts the tower's floors from 1. The building numbers them from its podium up. */
const numbered = (floor: number) => floor + FIRST_FLOOR - 1
const area = (carpet: number) => `${carpet.toFixed(1)} m²`
const size = (rect: [number, number, number, number]) =>
  clear(rect)
    .map((side) => side.toFixed(1))
    .join(' × ')
    .concat(' m')
const levelOf = (target: EventTarget) =>
  Number((target as Element).getAttribute('data-level')) || null

function Chevron({ turn }: { turn: number }) {
  return (
    <svg
      aria-hidden="true"
      height="16"
      style={{ transform: `rotate(${turn}deg)` }}
      viewBox="0 0 16 16"
      width="16"
    >
      <path
        d="M6 3l5 5-5 5"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.8"
      />
    </svg>
  )
}

function Stepper({
  name,
  title,
  value,
  back,
  on,
}: {
  name: string
  title: string
  value: string
  back: Way
  on: Way
}) {
  const key = (way: Way) => (
    <button
      aria-label={way.label}
      className="tower__key tower__key--step"
      disabled={way.off}
      onClick={way.go}
      type="button"
    >
      <Chevron turn={way.turn} />
    </button>
  )
  return (
    <div aria-label={name} className="tower__step" role="group">
      {key(back)}
      <p>
        <small>{title}</small>
        <strong>{value}</strong>
      </p>
      {key(on)}
    </div>
  )
}

/** Buttons to walk with where there are no keys: each moves for as long as it is held. */
function Pad({ on, onSteer }: { on: boolean; onSteer: (steer: Steer) => void }) {
  const held = (label: string, turn: number, steer: Steer) => (
    <button
      aria-label={label}
      onClick={(event) => {
        // Pressed from the keyboard there is nothing to hold, so it takes one step.
        if (event.detail !== 0) return
        onSteer(steer)
        window.setTimeout(() => onSteer(STILL), 320)
      }}
      onContextMenu={(event) => event.preventDefault()}
      onPointerCancel={() => onSteer(STILL)}
      onPointerDown={(event: ReactPointerEvent<HTMLButtonElement>) => {
        event.currentTarget.setPointerCapture(event.pointerId)
        onSteer(steer)
      }}
      onPointerUp={() => onSteer(STILL)}
      type="button"
    >
      <Chevron turn={turn} />
    </button>
  )
  return (
    <div aria-label="Walk" className="tower__pad" data-on={on} inert={!on} role="group">
      {held('Walk forward', -90, { ...STILL, ahead: 1 })}
      {held('Turn left', 180, { ...STILL, turn: 1 })}
      {held('Walk back', 90, { ...STILL, ahead: -1 })}
      {held('Turn right', 0, { ...STILL, turn: -1 })}
    </div>
  )
}

/**
 * The tower after the film. Turn it and pick a floor, read that floor's plan, open one home's
 * plan, then see that home in 3D: from above with its roof off, and on foot.
 */
export function Tower() {
  const track = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const you = useRef<SVGGElement>(null)
  const scene = useRef<TowerScene | null>(null)
  const [view, setView] = useState<View>('tower')
  const [floor, setFloor] = useState(START.floor)
  const [flat, setFlat] = useState(START.flat)
  // The 3D model is fetched as the tower nears the screen, not with the page.
  const [asked, setAsked] = useState(false)
  // null while the model loads, false where there is no WebGL to draw it.
  const [live, setLive] = useState<boolean | null>(null)
  const [state, setState] = useState(START)
  const [near, setNear] = useState<number | null>(null)
  const [nearHome, setNearHome] = useState<number | null>(null)
  const [kind, setKind] = useState<string | null>(null)
  // The tower's photograph stands in until its model is ready, and for anyone who prefers it.
  const [photo, setPhoto] = useState(true)
  const chose = useRef(false)
  const [hover, setHover] = useState<TowerHover | null>(null)

  // The tower comes up through the film's last picture as the page scrolls over its track.
  useEffect(() => {
    const root = track.current
    if (!root) return
    let start = 0
    let length = 1
    let shown = -1
    const arrive = () => {
      const at = Math.min(Math.max((window.scrollY - start) / length, 0), 1)
      if (at === shown) return
      shown = at
      root.style.setProperty('--arrive', String(at * at * (3 - 2 * at)))
      root.dataset.here = String(at > 0)
      root.dataset.landed = String(at > 0.7)
    }
    const measure = () => {
      start = root.getBoundingClientRect().top + window.scrollY
      length = root.offsetHeight - (stage.current?.offsetHeight ?? 0)
      arrive()
    }
    measure()
    window.addEventListener('scroll', arrive, { passive: true })
    window.addEventListener('resize', measure)
    return () => {
      window.removeEventListener('scroll', arrive)
      window.removeEventListener('resize', measure)
    }
  }, [])

  useEffect(() => {
    if (!stage.current) return
    const nearing = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setAsked(true)
      },
      { rootMargin: '900px' },
    )
    nearing.observe(stage.current)
    // On a bigger screen it is made ready once the house is, before anyone scrolls to it.
    const ahead = () => {
      if (Math.min(window.screen.width, window.screen.height) >= 700) setAsked(true)
    }
    window.addEventListener('metasiti:ready', ahead)
    return () => {
      nearing.disconnect()
      window.removeEventListener('metasiti:ready', ahead)
    }
  }, [])

  useEffect(() => {
    if (!asked) return
    let gone = false
    import('./tower/scene').then(({ TowerScene }) => {
      if (gone || !canvas.current) return
      try {
        scene.current = new TowerScene({
          canvas: canvas.current,
          onReady: () => {
            setLive(true)
            if (!chose.current) setPhoto(false)
          },
          onState: (next) => {
            setState(next)
            setFloor(next.floor)
            setFlat(next.flat)
          },
          onHover: setHover,
          onPick: (next) => {
            setFloor(next)
            setHover(null)
            setView('floor')
          },
          onStep: (at, x, z, turn) => {
            if (you.current) mark(you.current, HOMES[at]!, x, z, turn)
          },
        })
      } catch {
        // No WebGL here. The photograph and the plans read the same without it.
        setLive(false)
      }
    })
    return () => {
      gone = true
      scene.current?.dispose()
      scene.current = null
    }
  }, [asked])

  // The model draws the standing tower only while that is what is on show.
  useEffect(() => {
    if (!live || view === 'model') return
    if (view === 'tower' && !photo) scene.current?.showTower(floor)
    else scene.current?.close()
  }, [live, view, photo, floor])

  const home = HOMES[flat]!
  const number = numbered(floor)
  const { mode, walking } = state
  const above = view === 'model' && mode === 'floor'
  const inside = view === 'model' && mode === 'inside'
  const room = inside ? home.unit.spaces[state.room] : undefined
  const pointed = near ?? floor
  const told = nearHome === null ? null : HOMES[nearHome]!

  const openFloor = (next: number) => {
    setFloor(next)
    setNear(null)
    setView('floor')
  }
  const look = (still: boolean) => {
    chose.current = true
    setPhoto(still)
  }
  const openHome = (next: number) => {
    setFlat(next)
    setNearHome(null)
    setKind(null)
    setView('home')
  }
  const openModel = () => {
    scene.current?.open(floor, flat)
    setView('model')
  }
  const walkIn = () => {
    scene.current?.enter()
    // The keys that walk are read off the picture, so it takes the keyboard.
    canvas.current?.focus({ preventScroll: true })
  }
  // Inside, another floor is a cut, so the picture dips for a moment to carry it.
  const ride = (next: number) => {
    scene.current?.setFloor(next)
    if (!inside || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    canvas.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 460, easing: 'ease-out' })
  }
  const floors = (go: (next: number) => void, off = false) => ({
    name: 'Floor',
    title: 'Floor',
    value: String(number),
    back: { label: 'Floor down', turn: 90, off: off || floor <= 1, go: () => go(floor - 1) },
    on: { label: 'Floor up', turn: -90, off: off || floor >= FLOORS, go: () => go(floor + 1) },
  })
  const homes = (go: (next: number) => void) => ({
    name: 'Home',
    title: home.unit.beds,
    value: `Home ${home.no}`,
    back: {
      label: 'Previous home',
      turn: 180,
      go: () => go((flat + HOMES.length - 1) % HOMES.length),
    },
    on: { label: 'Next home', turn: 0, go: () => go((flat + 1) % HOMES.length) },
  })

  return (
    <section
      aria-labelledby="tower-title"
      className="tower"
      data-here="false"
      data-landed="false"
      id="tower"
      ref={track}
    >
      <div
        className="tower__stage"
        data-look={photo ? 'photo' : 'live'}
        data-mode={mode}
        data-view={view}
        ref={stage}
      >
        <div className="tower__photo">
          <img
            alt="A slim white tower of homes on a planted podium at dusk, seen from the air with the city round it."
            decoding="async"
            height={PHOTO.h}
            loading="lazy"
            src="/media/tower-dusk.jpg"
            width={PHOTO.w}
          />
          <svg
            aria-hidden="true"
            className="tower__bands"
            onClick={(event) => {
              const level = levelOf(event.target)
              if (level === null) return
              chose.current = true
              // A finger cannot point first, so its tap chooses the floor and the button opens it.
              if ((event.nativeEvent as PointerEvent).pointerType === 'touch') setFloor(level)
              else openFloor(level)
            }}
            onPointerLeave={() => setNear(null)}
            onPointerMove={(event) => setNear(levelOf(event.target))}
            viewBox={`0 0 ${PHOTO.w} ${PHOTO.h}`}
          >
            {BANDS.map(({ level, points }) => (
              <polygon
                data-level={level}
                data-near={level === near}
                data-on={level === floor}
                key={level}
                points={points}
              />
            ))}
          </svg>
          <p aria-hidden="true" className="tower__mark" style={beside(pointed)}>
            <strong>Floor {numbered(pointed)}</strong>
            <span>{HOMES.length} homes</span>
          </p>
        </div>
        <canvas
          aria-label={`A tower of ${FLOORS} floors of homes on a planted podium, in 3D. Drag or use the left and right arrow keys to turn it, and pick a floor to open its plan. A chosen home is shown from above with its roof off. Inside it, use W, A, S and D or the arrow keys to walk, and drag to look around.`}
          className="tower__canvas"
          ref={canvas}
          role="img"
          tabIndex={view === 'model' || (view === 'tower' && !photo) ? 0 : -1}
        />
        <div className="tower__veil" />
        <div aria-hidden="true" className="tower__foot" />
        {hover && view === 'tower' && (
          <p aria-hidden="true" className="tower__tag" style={{ left: hover.x, top: hover.y }}>
            <strong>Floor {numbered(hover.floor)}</strong>
            <span>{HOMES.length} homes. Click to open.</span>
          </p>
        )}

        <div className="wrap tower__head" data-on={view === 'tower'}>
          <h2 id="tower-title">
            Pick a floor.
            <br />
            Open any home.
          </h2>
          <p className="lead">
            Drag to turn the tower. Point at any floor from {FIRST_FLOOR} to {LAST_FLOOR}, open its
            plan of {HOMES.length} homes, then walk one in 3D.
          </p>
        </div>

        <div className="wrap tower__dock" data-on={view === 'tower'} inert={view !== 'tower'}>
          <div className="tower__panel">
            <label className="tower__floor">
              <span>
                Floor <output>{number}</output>
              </span>
              <input
                aria-valuetext={`Floor ${number}`}
                max={FLOORS}
                min={1}
                onChange={(event) => setFloor(Number(event.target.value))}
                type="range"
                value={floor}
              />
            </label>
            <button
              className="button button--walnut"
              onClick={() => openFloor(floor)}
              type="button"
            >
              Open floor {number}
              <Arrow on="walnut" />
            </button>
            <Walkthrough disabled={view !== 'tower'} />
            <div aria-label="View" className="tower__look" role="group">
              <button
                aria-pressed={!photo}
                disabled={!live}
                onClick={() => look(false)}
                type="button"
              >
                3D
              </button>
              <button aria-pressed={photo} onClick={() => look(true)} type="button">
                Photo
              </button>
            </div>
          </div>
        </div>

        <div className="wrap tower__sheet" data-on={view === 'floor'} inert={view !== 'floor'}>
          <div className="tower__side">
            <button className="tower__back" onClick={() => setView('tower')} type="button">
              <Chevron turn={180} />
              Back to the tower
            </button>
            <h3 className="tower__title">Floor {number}.</h3>
            <p className="lead">
              {HOMES.length} homes in two wings round the lift lobby. Pick one to open its plan.
            </p>
            <ul className="tower__kinds">
              {KINDS.map((each) => (
                <li
                  data-kind={each.kind}
                  key={each.kind}
                  onPointerEnter={() => setKind(each.kind)}
                  onPointerLeave={() => setKind(null)}
                >
                  <i />
                  <strong>{each.unit.beds}</strong>
                  <span>
                    {each.count} homes. {area(each.unit.carpet)}.
                  </span>
                </li>
              ))}
            </ul>
            <div className="tower__panel">
              <Stepper {...floors(setFloor)} />
            </div>
          </div>
          <div className="tower__plan">
            <FloorPlan kind={kind} near={nearHome} onNear={setNearHome} onPick={openHome} />
            <p aria-hidden="true" className="tower__told">
              {told
                ? `Home ${told.no}. ${told.unit.beds}. ${area(told.unit.carpet)}.`
                : 'Point at a home to read it. Pick it to open its plan.'}
            </p>
          </div>
        </div>

        <div className="wrap tower__sheet" data-on={view === 'home'} inert={view !== 'home'}>
          <div className="tower__side">
            <button className="tower__back" onClick={() => setView('floor')} type="button">
              <Chevron turn={180} />
              Back to floor {number}
            </button>
            <h3 className="tower__title">Home {home.no}.</h3>
            <dl className="tower__facts">
              <div>
                <dt>Type</dt>
                <dd>{home.unit.beds}</dd>
              </div>
              <div>
                <dt>Carpet area</dt>
                <dd>{area(home.unit.carpet)}</dd>
              </div>
              <div>
                <dt>Floor</dt>
                <dd>{number}</dd>
              </div>
            </dl>
            <KeyPlan flat={flat} />
            <ul className="tower__rooms">
              {home.unit.spaces
                .filter((space) => !space.quiet)
                .map((space) => (
                  <li key={space.id}>
                    <span>{space.name}</span>
                    <span>{size(space.rect)}</span>
                  </li>
                ))}
            </ul>
            <div className="tower__panel">
              <Stepper {...homes(setFlat)} />
            </div>
          </div>
          <button className="tower__card" disabled={!live} onClick={openModel} type="button">
            <HomePlan home={home} />
            <span className="tower__cue">
              {live
                ? 'Tap the plan to see it in 3D'
                : live === false
                  ? 'This browser cannot draw the 3D model.'
                  : 'Building the 3D model'}
              {live && <Arrow on="walnut" />}
            </span>
          </button>
        </div>

        <div className="wrap tower__head tower__head--model" data-on={view === 'model'}>
          <p className="tower__crumb">
            <strong>Home {home.no}</strong>
            <span>
              Floor {number}. {home.unit.beds}.
            </span>
          </p>
          <p className="tower__hint">
            {mode === 'floor'
              ? 'Drag to turn it. Pick another home to cross the floor.'
              : 'W A S D or the arrow keys to walk. Drag to look round.'}
          </p>
        </div>

        <div className="tower__map" data-on={inside}>
          <HomePlan home={home} you={you} />
          <p>
            <strong>{room?.name ?? `Home ${home.no}`}</strong>
            {room && <span>{size(room.rect)}</span>}
          </p>
        </div>

        <Pad on={inside} onSteer={(steer) => scene.current?.steer(steer)} />

        <div className="wrap tower__dock" data-on={view === 'model'} inert={view !== 'model'}>
          {mode === 'floor' || mode === 'out' ? (
            <div className="tower__panel">
              <button
                className="tower__key tower__key--back"
                disabled={!above}
                onClick={() => setView('home')}
                type="button"
              >
                2D plan
              </button>
              <Stepper {...homes((next) => scene.current?.focusOn(next))} />
              <Stepper {...floors(ride, !above)} />
              <button
                className="button button--walnut"
                disabled={!above}
                onClick={walkIn}
                type="button"
              >
                Walk home {home.no}
                <Arrow on="walnut" />
              </button>
            </div>
          ) : (
            <div className="tower__panel">
              <button
                className="tower__key tower__key--back"
                disabled={!inside}
                onClick={() => scene.current?.showPlan()}
                type="button"
              >
                Roof off
              </button>
              <button
                aria-pressed={walking}
                className="tower__key"
                disabled={!inside}
                onClick={() => scene.current?.setWalking(!walking)}
                type="button"
              >
                {walking ? 'Stop the tour' : 'Take the tour'}
              </button>
              <Stepper {...floors(ride, !inside)} />
            </div>
          )}
        </div>

        <p aria-live="polite" className="sr-only">
          {view === 'floor' && `Floor ${number}. Its plan is open. Pick one of its homes.`}
          {view === 'home' &&
            `Home ${home.no} on floor ${number}: ${home.unit.beds}, ${area(home.unit.carpet)}.`}
          {above && `Home ${home.no} in 3D, seen from above with its roof off.`}
          {inside && `Inside home ${home.no}. ${room?.name ?? ''}`}
        </p>
      </div>
    </section>
  )
}
