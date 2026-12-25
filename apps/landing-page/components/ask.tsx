'use client'

import { useEffect, useRef, useState } from 'react'
import { Sounds } from './ask/sound'
import { HOUSE, ITEMS, ROOMS, type Room, roomAt, WALLS } from './house/layout'
import type { HouseScene, Shot } from './house/scene'
import { watchHouse } from './house/stage'

const clamp = (value: number) => Math.min(Math.max(value, 0), 1)
const between = (value: number, from: number, to: number) => clamp((value - from) / (to - from))
const smooth = (value: number) => value * value * (3 - 2 * value)
const toward = (value: number, goal: number, step: number) =>
  value < goal ? Math.min(goal, value + step) : Math.max(goal, value - step)

/** Milliseconds: the waits round each step, the hold on the finished house, and the fade between showings. */
const BEFORE_SEND = 380
const AFTER_SEND = 260
const REST = 1300
const HOLD = 5600
const FADE = 500
/** How long the finished house takes to go back to its plan when a visitor asks for 2D. */
const TURN = 2400

const WALL_COUNT = WALLS.filter((wall) => !wall.h).length
const PIECES = ITEMS.filter((item) => !item.flatOnly).length

/** What is asked for and what comes back. `takes` is how long the building lasts. */
const STEPS = [
  {
    ask: `Draw a two bedroom home, ${HOUSE.w} by ${HOUSE.d} metres, and furnish it.`,
    doing: `Drawing ${WALL_COUNT} walls and ${ROOMS.length} rooms`,
    done: 'Plan drawn',
    detail: `${ROOMS.length} rooms, ${HOUSE.w * HOUSE.d} m², ${PIECES} pieces placed`,
    takes: 3800,
  },
  {
    ask: 'Raise it in 3D.',
    doing: `Raising the walls to ${HOUSE.wallHeight} m`,
    done: 'Model raised',
    detail: 'Every wall and piece at its real size',
    takes: 2300,
  },
  {
    ask: 'Add an upper floor with a terrace, then the roof.',
    doing: 'Adding the upper floor, the stair and the roof',
    done: 'Upper floor and roof on',
    detail: 'Two floors, a terrace and a pitched roof',
    takes: 2700,
  },
  {
    ask: 'Show me the finished house at dusk.',
    doing: 'Finishing the walls, the garden and the lamps',
    done: 'House finished',
    detail: 'In its garden at dusk with the lamps on',
    takes: 5400,
  },
] as const

/**
 * Nobody types evenly. These are the moments each letter of a request lands, counted from
 * its first: quick inside a word, slower after a comma, with the odd pause. The same every showing.
 */
function keystrokes(text: string, seed: number) {
  let state = seed
  const random = () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 2 ** 32
  }
  let at = 0
  return [...text].map((_, index) => {
    const before = text[index - 1]
    at += 36 + random() * 64
    if (before === ' ') at += random() * 34
    if (before === ',' || before === '.') at += 170
    if (random() < 0.07) at += 150
    return at
  })
}

/** When each step is typed, sent, built and reported, in milliseconds from the start of a showing. */
const CUES = (() => {
  let at = 900
  const cues = STEPS.map((step, index) => {
    const typeFrom = at
    const keys = keystrokes(step.ask, index + 11).map((wait) => typeFrom + wait)
    const sendAt = (keys.at(-1) ?? typeFrom) + BEFORE_SEND
    const buildFrom = sendAt + AFTER_SEND
    const buildTo = buildFrom + step.takes
    at = buildTo + REST
    return { typeFrom, keys, sendAt, buildFrom, buildTo }
  })
  return { cues, finished: at, length: at + HOLD + FADE }
})()

/** How many steps have been asked, begun and finished, and what is in the box being typed. */
type Chat = { asked: number; begun: number; done: number; typed: string }

function chatAt(time: number): Chat {
  const chat: Chat = { asked: 0, begun: 0, done: 0, typed: '' }
  CUES.cues.forEach((cue, index) => {
    if (time >= cue.sendAt) chat.asked = index + 1
    else if (time >= cue.typeFrom && chat.asked === index) {
      chat.typed = STEPS[index]!.ask.slice(0, cue.keys.filter((key) => key <= time).length)
    }
    if (time >= cue.buildFrom) chat.begun = index + 1
    if (time >= cue.buildTo) chat.done = index + 1
  })
  return chat
}

/** The house as the steps have built it this far. */
function shotAt(time: number): Shot {
  const [draw, raise, lid, finish] = CUES.cues.map((cue) =>
    between(time, cue.buildFrom, cue.buildTo),
  ) as [number, number, number, number]
  return {
    drawn: draw,
    raise: smooth(raise),
    top: smooth(lid),
    // The house is finished and the car is in before the light goes.
    site: smooth(between(finish, 0, 0.5)),
    drive: between(finish, 0.15, 0.6),
    light: smooth(between(finish, 0.5, 1)),
    turn: -14 * smooth(between(time, CUES.finished, CUES.length)),
    inside: 0,
    walk: 0,
    lift: 0,
    aside: 0,
    wire: 0,
  }
}

/**
 * The way back to the plan, one thing at a time as the film does it, so the house is never
 * in a state the film has not drawn before: lamps out, out of its garden, roof off, walls down.
 */
const UNDO = { light: [0, 0.2], site: [0.2, 0.5], top: [0.5, 0.74], raise: [0.74, 1] } as const

/** How far along that way this house has nothing to undo. */
const undoFrom = (shot: Shot) =>
  shot.light > 0
    ? UNDO.light[0]
    : shot.site > 0
      ? UNDO.site[0]
      : shot.top > 0
        ? UNDO.top[0]
        : UNDO.raise[0]

/**
 * The same house as a visitor asked to see it. `flat` takes it back to its plan, and `stood`
 * raises a drawn plan that the showing has not raised yet.
 */
function seenAs(shot: Shot, flat: number, stood: number): Shot {
  const left = (part: keyof typeof UNDO) => 1 - smooth(between(flat, UNDO[part][0], UNDO[part][1]))
  return {
    ...shot,
    light: shot.light * left('light'),
    site: shot.site * left('site'),
    top: shot.top * left('top'),
    raise: Math.max(shot.raise, smooth(stood) * between(shot.drawn, 0.8, 1)) * left('raise'),
  }
}

const LABEL = `A showing of MetaSiti building a house from ${STEPS.length} typed requests: its plan, the model, the upper floor and roof, then the finished house in its garden at dusk. Drag or use the left and right arrow keys to turn it.`

type Shown = Chat & { model: boolean; heard: boolean }

/**
 * A showing of the editor being asked for a house in plain words: each request is typed, sent
 * and built on the page's own 3D house, which this borrows from the film while the film is out
 * of sight. It plays, with sound, only while it is on screen.
 */
export function Ask() {
  const root = useRef<HTMLDivElement>(null)
  const view = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const log = useRef<HTMLDivElement>(null)
  const chip = useRef<HTMLParagraphElement>(null)
  const pinned = useRef(true)
  const controls = useRef({
    play: (_playing: boolean) => {},
    mute: (_muted: boolean) => {},
    see: (_view: 'plan' | 'model') => {},
  })
  const [shown, setShown] = useState<Shown>(() => ({
    ...chatAt(0),
    model: false,
    heard: false,
  }))
  const [playing, setPlaying] = useState(true)
  const [muted, setMuted] = useState(false)
  const [chat, setChat] = useState(true)
  const [live, setLive] = useState(false)
  const [room, setRoom] = useState<Room | null>(null)

  useEffect(() => {
    const window_ = root.current
    const host = stage.current
    const box = frame.current
    const pane = view.current
    if (!window_ || !host || !box || !pane) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const voice = new Sounds()
    let offered: HouseScene | null = null
    let lent: HouseScene | null = null
    let gone = false
    let near = false
    let seen = false
    let wanted = !reduced.matches
    let quiet = false
    setPlaying(wanted)
    // A visitor who asked for less motion is shown the finished house, and can still press play.
    let time = reduced.matches ? CUES.finished : 0
    let heard = time
    let forced: 'plan' | 'model' | null = null
    let flat = 0
    let stood = 0
    let pointable = false
    let frameId = 0
    let last = 0
    let key = ''

    /** The sounds of everything that happened between the last frame and this one. */
    const listen = (from: number, to: number) => {
      const passed = (at: number) => from < at && to >= at
      CUES.cues.forEach((cue, index) => {
        const step = STEPS[index]!
        cue.keys.forEach((at, letter) => {
          if (passed(at)) voice.key(step.ask[letter] === ' ' ? 'space' : 'letter')
        })
        if (passed(cue.sendAt)) {
          voice.key('return')
          voice.send()
        }
        if (passed(cue.buildTo)) voice.done()
        const seconds = step.takes / 1000
        if (index === 0) {
          const wall = (at: number) =>
            Math.min(
              Math.ceil((between(at, cue.buildFrom, cue.buildTo) / 0.8) * WALLS.length),
              WALLS.length,
            )
          if (wall(to) > wall(from)) voice.stroke()
        }
        if (index === 1 && passed(cue.buildFrom)) voice.rise(seconds)
        if (index === 2 && passed(cue.buildFrom)) voice.rise(seconds * 0.8)
        if (index === 2 && passed(cue.buildFrom + step.takes * 0.84)) voice.land()
        if (index === 3 && passed(cue.buildFrom)) voice.glow(seconds)
      })
    }

    const draw = () => {
      const shot = seenAs(shotAt(time), flat, stood)
      // Rooms can be pointed at while they can be seen: before the roof goes on.
      pointable = shot.top < 0.5 && shot.site < 0.5 && shot.drawn > 0.8
      const next: Shown = { ...chatAt(time), model: shot.raise > 0.5, heard: voice.heard }
      const nextKey = JSON.stringify(next)
      if (nextKey !== key) {
        key = nextKey
        setShown(next)
      }
      // The showing fades out at its end and in again at its start.
      const veil = Math.max(
        between(time, CUES.length - FADE, CUES.length),
        1 - between(time, 0, FADE),
      )
      host.style.opacity = String(1 - veil)
      box.style.setProperty('--site', shot.site.toFixed(3))
      lent?.show(shot)
    }

    const tick = (now: number) => {
      frameId = 0
      if (gone) return
      const dt = Math.min(now - last, 50)
      last = now
      if (wanted) {
        time += dt
        if (time >= CUES.length) {
          time = 0
          heard = 0
          forced = null
        }
        listen(heard, time)
        heard = time
      }
      const step = reduced.matches ? 1 : dt / TURN
      const from = undoFrom(shotAt(time))
      if (forced === 'plan') flat = toward(Math.max(flat, from), 1, step)
      else flat = flat <= from ? 0 : toward(flat, 0, step)
      stood = toward(stood, forced === 'model' ? 1 : 0, step * 2)
      draw()
      run()
    }
    const turning = () =>
      flat !== (forced === 'plan' ? 1 : 0) || stood !== (forced === 'model' ? 1 : 0)
    const run = () => {
      if (frameId || gone || !seen || !(wanted || turning())) return
      last = performance.now()
      frameId = requestAnimationFrame(tick)
    }
    /** Sound follows the showing: on while it plays on screen, off the moment it leaves. */
    const tune = () => voice.want(seen && wanted && !quiet)

    controls.current = {
      play: (play) => {
        wanted = play
        // Played again from the finished house, it starts over.
        if (play && time >= CUES.finished) time = heard = 0
        tune()
        draw()
        run()
      },
      mute: (mute) => {
        quiet = mute
        tune()
        draw()
      },
      see: (choice) => {
        forced = choice
        run()
      },
    }

    /** The house comes over while this is near the window, and goes back to the film when it is not. */
    const settle = () => {
      if (near && offered && !lent) {
        lent = offered
        lent.lend(host, box, LABEL)
        setLive(true)
        draw()
      } else if (lent && !(near && offered)) {
        lent.giveBack()
        lent = null
        setLive(false)
      }
    }
    const unwatch = watchHouse((house) => {
      offered = house
      settle()
    })

    const nearby = new IntersectionObserver(
      ([entry]) => {
        near = Boolean(entry?.isIntersecting)
        settle()
      },
      { rootMargin: '300px 0px' },
    )
    // Played only while a good part of it can be seen.
    const watcher = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return
        if (entry.intersectionRatio >= 0.4) seen = true
        else if (entry.intersectionRatio < 0.15) seen = false
        tune()
        run()
      },
      { threshold: [0, 0.15, 0.4] },
    )
    nearby.observe(window_)
    watcher.observe(window_)

    const point = (event: PointerEvent) => {
      const at =
        event.pointerType === 'mouse' && !event.buttons && pointable
          ? lent?.floorAt(event.clientX, event.clientY)
          : null
      const pointed = at ? roomAt(at[0], at[1]) : null
      if (pointed && chip.current) {
        const edge = pane.getBoundingClientRect()
        chip.current.style.translate = `${event.clientX - edge.left + 14}px ${event.clientY - edge.top + 16}px`
      }
      setRoom(pointed)
    }
    const leave = () => setRoom(null)
    host.addEventListener('pointermove', point)
    host.addEventListener('pointerleave', leave)

    return () => {
      gone = true
      cancelAnimationFrame(frameId)
      unwatch()
      nearby.disconnect()
      watcher.disconnect()
      host.removeEventListener('pointermove', point)
      host.removeEventListener('pointerleave', leave)
      lent?.giveBack()
      voice.close()
    }
  }, [])

  // The newest line stays in sight unless the visitor has scrolled back to read.
  const lines = shown.asked + shown.begun + shown.done
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when a line is added, which is what `lines` counts
  useEffect(() => {
    const list = log.current
    if (list && pinned.current) list.scrollTo({ top: list.scrollHeight, behavior: 'smooth' })
  }, [lines])

  const busy = shown.begun > shown.done
  const status = busy
    ? STEPS[shown.begun - 1]!.doing
    : shown.done
      ? STEPS[shown.done - 1]!.done
      : 'New project'

  return (
    <div className="ask__window" data-chat={chat} data-live={live} ref={root}>
      <div className="ask__chat" hidden={!chat} id="ask-chat">
        <div className="ask__title">
          <img alt="" height={36} src="/brand/metasiti-logo-small.svg" width={36} />
          <p>
            <strong>Ask MetaSiti</strong>
            <span>Palm Grove</span>
          </p>
          <button
            aria-label={playing ? 'Pause the showing' : 'Play the showing'}
            onClick={() => {
              controls.current.play(!playing)
              setPlaying(!playing)
            }}
            type="button"
          >
            <svg aria-hidden="true" height="18" viewBox="0 0 24 24" width="18">
              <path
                d={playing ? 'M8 5v14M16 5v14' : 'M8 5l11 7-11 7z'}
                fill={playing ? 'none' : 'currentColor'}
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2.2"
              />
            </svg>
          </button>
          <button
            aria-label="Sound"
            aria-pressed={!muted}
            onClick={() => {
              controls.current.mute(!muted)
              setMuted(!muted)
            }}
            title={
              muted
                ? 'Sound off'
                : shown.heard || !playing
                  ? 'Sound on'
                  : 'Press anywhere for sound'
            }
            type="button"
          >
            <svg aria-hidden="true" height="18" viewBox="0 0 24 24" width="18">
              <path
                d={
                  muted
                    ? 'M4 9.5v5h3.5l5 4v-13l-5 4zM16.5 9.5l5 5M21.5 9.5l-5 5'
                    : 'M4 9.5v5h3.5l5 4v-13l-5 4zM16 9a4.2 4.2 0 0 1 0 6M18.6 6.4a8 8 0 0 1 0 11.2'
                }
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="1.9"
              />
            </svg>
          </button>
        </div>

        <div
          className="ask__log"
          data-lenis-prevent
          onScroll={(event) => {
            const list = event.currentTarget
            pinned.current = list.scrollHeight - list.scrollTop - list.clientHeight < 48
          }}
          ref={log}
        >
          <p className="ask__ready">
            <strong>MetaSiti is ready</strong>
            <span>Palm Grove, a new project</span>
          </p>
          {STEPS.slice(0, shown.asked).map((step, index) => (
            <div className="ask__turn" key={step.ask}>
              <p className="ask__asked">{step.ask}</p>
              {shown.begun > index && (
                <p className="ask__doing" data-busy={shown.done <= index}>
                  <i />
                  {step.doing}
                </p>
              )}
              {shown.done > index && (
                <p className="ask__done">
                  <strong>{step.done}</strong>
                  <span>{step.detail}</span>
                </p>
              )}
            </div>
          ))}
        </div>

        <p aria-hidden="true" className="ask__bar">
          <span className="ask__words" data-empty={!shown.typed}>
            {shown.typed || 'Ask for a home, a room or a change'}
            {shown.typed && <i />}
          </span>
          <span className="ask__send" data-on={Boolean(shown.typed)}>
            <svg fill="none" height="18" viewBox="0 0 24 24" width="18">
              <path
                d="M12 19V5M5.5 11.5L12 5l6.5 6.5"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2.4"
              />
            </svg>
          </span>
        </p>
      </div>

      <div className="ask__view" ref={view}>
        <img
          alt="A two bedroom home in 3D, seen from above with the roof off."
          className="ask__still"
          height={1437}
          loading="lazy"
          src="/img/hero-palm-grove.png"
          width={1680}
        />
        <div className="ask__stage" ref={stage} />
        <div className="ask__frame" ref={frame} />
        <div className="ask__tools">
          <button
            aria-controls="ask-chat"
            aria-expanded={chat}
            aria-label="Chat"
            onClick={() => setChat(!chat)}
            type="button"
          >
            <svg aria-hidden="true" fill="none" height="20" viewBox="0 0 24 24" width="20">
              <path
                d="M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v8.5A1.5 1.5 0 0 1 19 17h-7l-4.5 3.5V17H5a1.5 1.5 0 0 1-1.5-1.5V7A1.5 1.5 0 0 1 5 5.5z"
                stroke="currentColor"
                strokeLinejoin="round"
                strokeWidth="1.9"
              />
            </svg>
          </button>
          <div aria-label="View" className="ask__views" role="group">
            <button
              aria-pressed={!shown.model}
              onClick={() => controls.current.see('plan')}
              type="button"
            >
              2D
            </button>
            <button
              aria-pressed={shown.model}
              onClick={() => controls.current.see('model')}
              type="button"
            >
              3D
            </button>
          </div>
        </div>
        <p className="ask__status" data-busy={busy}>
          <i />
          {status}
        </p>
        <p aria-hidden="true" className="ask__hint" data-on={live && shown.model}>
          Drag to turn
        </p>
        <p aria-hidden="true" className="ask__room" data-on={Boolean(room)} ref={chip}>
          {room?.name}
          <span>{room?.area}</span>
        </p>
      </div>
    </div>
  )
}
