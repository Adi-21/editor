/**
 * Screen colour to printed ink (P1-J01).
 *
 * The plan on screen is drawn on the editor's own surface, which is dark
 * in the default theme: light strokes on a dark field. Paper is white, so
 * those strokes would arrive invisible. Rather than keep a second palette
 * in step with the first, the export re-inks what is on screen: lightness
 * is flipped when the surface it was drawn on is dark, hue and saturation
 * are kept, so a blue zone prints blue and a white wall prints black.
 */

export interface Rgb {
  r: number
  g: number
  b: number
}

export type InkRole = 'stroke' | 'fill'

export interface InkOptions {
  /** The plan was drawn on a dark surface, so flip lightness for paper. */
  invert: boolean
  /** Black-and-white sheet: every ink resolves to black or white. */
  mono: boolean
  role: InkRole
}

const HEX_SHORT = /^#([\da-f])([\da-f])([\da-f])$/i
const HEX_LONG = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})(?:[\da-f]{2})?$/i
const RGB_FUNC = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i

export function parseCssColour(value: string): Rgb | null {
  const input = value.trim()

  const short = HEX_SHORT.exec(input)
  if (short) {
    const [, r = '0', g = '0', b = '0'] = short
    return {
      r: Number.parseInt(r + r, 16),
      g: Number.parseInt(g + g, 16),
      b: Number.parseInt(b + b, 16),
    }
  }

  const long = HEX_LONG.exec(input)
  if (long) {
    const [, r = '00', g = '00', b = '00'] = long
    return {
      r: Number.parseInt(r, 16),
      g: Number.parseInt(g, 16),
      b: Number.parseInt(b, 16),
    }
  }

  const func = RGB_FUNC.exec(input)
  if (func) {
    const [, r = '0', g = '0', b = '0'] = func
    return {
      r: clampChannel(Number(r)),
      g: clampChannel(Number(g)),
      b: clampChannel(Number(b)),
    }
  }

  return null
}

export function formatHex({ r, g, b }: Rgb): string {
  return `#${[r, g, b].map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`
}

/** Perceived brightness, 0 (black) to 1 (white). */
export function relativeLuminance({ r, g, b }: Rgb): number {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
}

/** Whether a plan drawn on this surface colour needs flipping for paper. */
export function shouldInvertForPrint(surfaceColour: string): boolean {
  const rgb = parseCssColour(surfaceColour)
  if (!rgb) return false
  return relativeLuminance(rgb) < 0.5
}

/**
 * Re-ink one colour. Values the export cannot read — `none`,
 * `currentColor`, a pattern `url(...)` — are returned untouched: they
 * either draw nothing or are resolved elsewhere, and guessing at them
 * would be worse than leaving them.
 */
export function printInk(value: string, options: InkOptions): string {
  const input = value.trim()
  if (!input || input === 'none' || input === 'transparent') return input
  if (input.startsWith('url(') || input === 'currentColor' || input === 'inherit') return input

  const rgb = parseCssColour(input)
  if (!rgb) return input

  const inked = options.invert ? flipLightness(rgb) : rgb

  if (!options.mono) return formatHex(inked)

  // A stroke that is not drawn is not a line. Fills keep their weight:
  // dark poché stays solid, a pale room fill drops out to paper.
  if (options.role === 'stroke') return '#000000'
  return relativeLuminance(inked) < 0.55 ? '#000000' : '#ffffff'
}

function clampChannel(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(255, Math.max(0, value))
}

/** Keep hue and saturation, mirror lightness about 0.5. */
function flipLightness(rgb: Rgb): Rgb {
  const { h, s, l } = rgbToHsl(rgb)
  return hslToRgb({ h, s, l: 1 - l })
}

interface Hsl {
  h: number
  s: number
  l: number
}

function rgbToHsl({ r, g, b }: Rgb): Hsl {
  const red = r / 255
  const green = g / 255
  const blue = b / 255
  const max = Math.max(red, green, blue)
  const min = Math.min(red, green, blue)
  const l = (max + min) / 2

  if (max === min) return { h: 0, s: 0, l }

  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)

  let h: number
  if (max === red) h = ((green - blue) / d + (green < blue ? 6 : 0)) / 6
  else if (max === green) h = ((blue - red) / d + 2) / 6
  else h = ((red - green) / d + 4) / 6

  return { h, s, l }
}

function hslToRgb({ h, s, l }: Hsl): Rgb {
  if (s === 0) {
    const v = Math.round(l * 255)
    return { r: v, g: v, b: v }
  }

  const q = l < 0.5 ? l * (1 + s) : l + s - l * s
  const p = 2 * l - q

  return {
    r: Math.round(hueToChannel(p, q, h + 1 / 3) * 255),
    g: Math.round(hueToChannel(p, q, h) * 255),
    b: Math.round(hueToChannel(p, q, h - 1 / 3) * 255),
  }
}

function hueToChannel(p: number, q: number, t: number): number {
  let hue = t
  if (hue < 0) hue += 1
  if (hue > 1) hue -= 1
  if (hue < 1 / 6) return p + (q - p) * 6 * hue
  if (hue < 1 / 2) return q
  if (hue < 2 / 3) return p + (q - p) * (2 / 3 - hue) * 6
  return p
}
