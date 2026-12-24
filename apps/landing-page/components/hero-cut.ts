const clamp = (value: number) => Math.min(1, Math.max(0, value))
const between = (value: number, from: number, to: number) => clamp((value - from) / (to - from))
const ease = (t: number) => 1 - (1 - t) ** 3
const inOut = (t: number) => t * t * (3 - 2 * t)

/** The parts of the opening's scroll in which the sheet rises over the hero, and its words open. */
export const CURTAIN = [0.035, 0.16] as const
const OPEN = [0.165, 0.27] as const
/** The part in which the letters grow until one of them fills the window. */
export const ZOOM = [0.29, 0.6] as const

type Parts = {
  root: HTMLElement
  stage: HTMLElement
  /** The Night sheet, drawn with the words cut out of it. */
  sheet: HTMLCanvasElement
  reduced: MediaQueryList
}

const WORDS = ['Experience', 'the', 'impossible.'] as const
const TRACKING = -0.045

/**
 * The cut between the hero and the film: a Night sheet rises over the hero like a curtain,
 * the headline opens in it as cut-out letters with the house showing through, and scrolling
 * grows them until the reader is through one and standing in front of the house.
 */
export function heroCut({ root, stage, sheet, reduced }: Parts) {
  const context = sheet.getContext('2d')
  const night = getComputedStyle(root).getPropertyValue('--night').trim() || '#211A3D'
  const family = getComputedStyle(root).fontFamily
  let k = 0
  let width = 0
  let height = 0
  let ratio = 1
  let size = 100
  let spots: { x: number; y: number }[] = []
  let origin = { x: 0, y: 0 }
  let reach = 1

  const setType = (px: number) => {
    if (!context) return
    context.font = `500 ${px}px ${family}`
    context.letterSpacing = `${TRACKING * px}px`
  }

  const fit = () => {
    width = stage.clientWidth
    height = stage.clientHeight
    if (!context || !width || !height) return
    ratio = Math.min(window.devicePixelRatio || 1, 2)
    sheet.width = Math.round(width * ratio)
    sheet.height = Math.round(height * ratio)

    setType(100)
    const [first, second, third] = WORDS.map((word) => context.measureText(word).width) as [
      number,
      number,
      number,
    ]
    const narrow = width < 700 || width < height
    const margin = narrow ? 20 : 32
    const gap = 24
    const widest = narrow ? Math.max(first, second, third) : Math.max(first, second + gap + third)
    size = Math.min(((width - margin * 2) / widest) * 100, height * (narrow ? 0.19 : 0.29))
    const leading = size * 0.9
    const foot = height - margin - size * 0.24
    spots = narrow
      ? WORDS.map((_, index) => ({ x: margin, y: foot - leading * (WORDS.length - 1 - index) }))
      : [
          { x: margin, y: foot - leading },
          { x: margin, y: foot },
          { x: margin + ((second + gap) * size) / 100, y: foot },
        ]

    // The reader goes in through the stem of the "l" in "impossible."
    setType(size)
    const before = context.measureText('impossib').width
    const stem = context.measureText('l').width - TRACKING * size
    origin = { x: spots[2]!.x + before + stem / 2, y: foot - size * 0.36 }
    const far = Math.hypot(
      Math.max(origin.x, width - origin.x),
      Math.max(origin.y, height - origin.y),
    )
    reach = far / (size * 0.03)
    paint()
  }

  const paint = () => {
    const still = reduced.matches
    const rise = inOut(between(k, CURTAIN[0], CURTAIN[1]))
    const opened = between(k, OPEN[0], OPEN[1])
    const zoom = between(k, ZOOM[0], ZOOM[1])
    const away = rise <= 0 || zoom >= 1
    root.dataset.gone = String(away)
    if (away || !context || !width) return
    context.setTransform(ratio, 0, 0, ratio, 0, 0)
    context.clearRect(0, 0, width, height)
    context.globalCompositeOperation = 'source-over'
    context.globalAlpha = 1 - between(zoom, 0.84, 1)
    context.fillStyle = night
    const top = height * (1 - rise)
    context.fillRect(0, top, width, height - top)

    // Reduced motion gets the sheet at rest, then the house, with no flight between them.
    const scale = still ? 1 : reach ** zoom
    context.globalCompositeOperation = 'destination-out'
    context.translate(origin.x, origin.y)
    context.scale(scale, scale)
    context.translate(-origin.x, -origin.y)
    setType(size)
    WORDS.forEach((word, index) => {
      const t = still ? 1 : ease(clamp((opened - index * 0.16) / 0.68))
      context.globalAlpha = t
      context.fillText(word, spots[index]!.x, spots[index]!.y + (1 - t) * size * 0.3)
    })
    const shown = still ? 1 : opened
    root.style.setProperty('--meta', String(shown * (1 - between(k, ZOOM[0], ZOOM[0] + 0.05))))
  }

  fit()
  document.fonts.ready.then(fit)

  return {
    fit,
    /** Where the reader is in the opening, 0 to 1. */
    seek(progress: number) {
      k = progress
      paint()
    },
  }
}
