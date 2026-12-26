const UNLOCKS = ['pointerdown', 'keydown', 'touchend'] as const
/** How long the page has been still, in milliseconds, before the sound is set up. */
const STILL = 250

/**
 * The sounds of the build, made in the browser so there is nothing to download. A browser
 * lets a page make sound only once the visitor has pressed something on it, so until then
 * `want(true)` waits for the first press anywhere on the page.
 */
export class Sounds {
  private context: AudioContext | null = null
  private out: AudioNode | null = null
  private hiss: AudioBuffer | null = null
  private wanted = false
  private waiting = 0

  /** Whether sound is coming out now. */
  get heard() {
    return this.wanted && this.context?.state === 'running'
  }

  want(wanted: boolean) {
    if (this.wanted === wanted) return
    this.wanted = wanted
    if (!wanted) {
      this.stopWaiting()
      this.context?.suspend()
    } else if (this.context) this.open()
    else {
      window.addEventListener('scroll', this.wait, { passive: true })
      this.wait()
    }
  }

  // The first sound on a page holds it up for about a tenth of a second while the browser starts
  // its audio, so that waits until the visitor has stopped scrolling.
  private wait = () => {
    window.clearTimeout(this.waiting)
    this.waiting = window.setTimeout(this.open, STILL)
  }

  private stopWaiting() {
    window.clearTimeout(this.waiting)
    window.removeEventListener('scroll', this.wait)
  }

  close() {
    this.wanted = false
    this.stopWaiting()
    for (const press of UNLOCKS) window.removeEventListener(press, this.open)
    this.context?.close()
    this.context = null
  }

  /** One key going down and coming back up. The space bar and Return are bigger, lower keys. */
  key(kind: 'letter' | 'space' | 'return' = 'letter') {
    const now = this.now()
    if (now === null) return
    const big = kind === 'letter' ? 1 : 1.5
    const level = (0.75 + Math.random() * 0.5) * big
    const pan = Math.random() * 0.5 - 0.25
    // The cap hitting the plate, the case ringing under it, and the cap springing back.
    this.noise({ at: now, lasts: 0.02, level: 0.1 * level, band: 3400 + Math.random() * 1600, pan })
    this.noise({ at: now, lasts: 0.055 * big, level: 0.3 * level, low: 620 / big, pan })
    this.tone({ at: now, from: 165 / big, to: 85 / big, lasts: 0.05 * big, level: 0.11 * level })
    this.noise({
      at: now + 0.07 + Math.random() * 0.04,
      lasts: 0.014,
      level: 0.035 * level,
      band: 2500 + Math.random() * 700,
      pan,
    })
  }

  /** The request going off. */
  send() {
    this.tone({ from: 520, to: 880, lasts: 0.16, level: 0.06, attack: 0.02 })
  }

  /** A pencil line: one wall going down on the plan. */
  stroke() {
    this.noise({ lasts: 0.13, level: 0.07, band: 1500 + Math.random() * 900, attack: 0.03 })
  }

  /** Something standing up or coming down over this many seconds. */
  rise(seconds: number) {
    this.tone({ from: 110, to: 330, lasts: seconds, level: 0.05, attack: seconds * 0.6 })
    this.noise({ lasts: seconds, level: 0.03, low: 900, attack: seconds * 0.7 })
  }

  /** The upper floor settling onto the walls. */
  land() {
    this.tone({ from: 120, to: 48, lasts: 0.22, level: 0.2 })
    this.noise({ lasts: 0.12, level: 0.12, low: 380 })
  }

  /** The lamps of the finished house coming on over this many seconds. */
  glow(seconds: number) {
    const now = this.now()
    if (now === null) return
    for (const [pitch, after] of [
      [261.6, 0],
      [392, 0.12],
      [523.3, 0.24],
    ] as const) {
      this.tone({
        at: now + after * seconds,
        from: pitch,
        to: pitch,
        lasts: seconds,
        level: 0.028,
        attack: seconds * 0.5,
      })
    }
  }

  /** A step finished. */
  done() {
    const now = this.now()
    if (now === null) return
    this.tone({ at: now, from: 880, to: 880, lasts: 0.5, level: 0.05, attack: 0.008 })
    this.tone({ at: now + 0.1, from: 1318.5, to: 1318.5, lasts: 0.6, level: 0.04, attack: 0.008 })
  }

  private open = () => {
    this.stopWaiting()
    for (const press of UNLOCKS) window.removeEventListener(press, this.open)
    if (!this.wanted) return
    // Before the first press a new context would only be refused, with a warning in the console.
    if (!this.context && !navigator.userActivation?.hasBeenActive) {
      for (const press of UNLOCKS) window.addEventListener(press, this.open, { once: true })
      return
    }
    if (!this.context) {
      const context = new AudioContext()
      const squash = context.createDynamicsCompressor()
      const master = context.createGain()
      master.gain.value = 0.8
      squash.connect(master).connect(context.destination)
      const hiss = context.createBuffer(1, context.sampleRate, context.sampleRate)
      const samples = hiss.getChannelData(0)
      for (let at = 0; at < samples.length; at++) samples[at] = Math.random() * 2 - 1
      this.context = context
      this.out = squash
      this.hiss = hiss
    }
    this.context.resume()
  }

  private now() {
    return this.heard && this.context ? this.context.currentTime : null
  }

  /** A burst of hiss, kept to a band round `band` hertz or to what lies under `low`. */
  private noise({
    at,
    lasts,
    level,
    band,
    low,
    pan = 0,
    attack = 0.001,
  }: {
    at?: number
    lasts: number
    level: number
    band?: number
    low?: number
    pan?: number
    attack?: number
  }) {
    const now = this.now()
    if (now === null || !this.context || !this.out || !this.hiss) return
    const start = at ?? now
    const source = this.context.createBufferSource()
    source.buffer = this.hiss
    const filter = this.context.createBiquadFilter()
    filter.type = band ? 'bandpass' : 'lowpass'
    filter.frequency.value = band ?? low ?? 1000
    filter.Q.value = band ? 1.1 : 0.7
    const loud = this.context.createGain()
    loud.gain.setValueAtTime(0.0001, start)
    loud.gain.exponentialRampToValueAtTime(level, start + attack)
    loud.gain.exponentialRampToValueAtTime(0.0001, start + lasts)
    const place = this.context.createStereoPanner()
    place.pan.value = pan
    source.connect(filter).connect(loud).connect(place).connect(this.out)
    source.start(start, Math.random() * 0.8)
    source.stop(start + lasts + 0.02)
  }

  private tone({
    at,
    from,
    to,
    lasts,
    level,
    attack = 0.002,
  }: {
    at?: number
    from: number
    to: number
    lasts: number
    level: number
    attack?: number
  }) {
    const now = this.now()
    if (now === null || !this.context || !this.out) return
    const start = at ?? now
    const voice = this.context.createOscillator()
    voice.frequency.setValueAtTime(from, start)
    voice.frequency.exponentialRampToValueAtTime(to, start + lasts)
    const loud = this.context.createGain()
    loud.gain.setValueAtTime(0.0001, start)
    loud.gain.exponentialRampToValueAtTime(level, start + attack)
    loud.gain.exponentialRampToValueAtTime(0.0001, start + lasts)
    voice.connect(loud).connect(this.out)
    voice.start(start)
    voice.stop(start + lasts + 0.02)
  }
}
