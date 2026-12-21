// Scene data is always metres, square metres and radians (ROADMAP G2). This module is
// the only place that converts to and from the units people read and type.

export type LengthUnit = 'ft-in' | 'ft' | 'in' | 'm' | 'cm' | 'mm'
export type AreaUnit = 'sqm' | 'sqft' | 'sqyd'
export type InchFraction = 1 | 2 | 4 | 8 | 16
/** A project's own display units, saved on the site (P1-F01). */
export type ProjectUnits = { length: LengthUnit; area: AreaUnit; inchFraction: InchFraction }
/** How lengths and areas are shown: the old metric/imperial switch, or a project's own units. */
export type UnitSystem = 'metric' | 'imperial' | ProjectUnits

type DecimalLengthUnit = Exclude<LengthUnit, 'ft-in'>

const METRES_PER: Record<DecimalLengthUnit, number> = {
  ft: 0.3048,
  in: 0.0254,
  m: 1,
  cm: 0.01,
  mm: 0.001,
}

const LENGTH_SUFFIX: Record<DecimalLengthUnit, string> = {
  ft: "'",
  in: '"',
  m: 'm',
  cm: 'cm',
  mm: 'mm',
}

const LENGTH_DECIMALS: Record<DecimalLengthUnit, number> = { ft: 2, in: 1, m: 2, cm: 1, mm: 0 }

const SQUARE_METRES_PER: Record<AreaUnit, number> = {
  sqm: 1,
  sqft: 0.3048 ** 2,
  sqyd: 0.9144 ** 2,
}

const AREA_SUFFIX: Record<AreaUnit, string> = { sqm: 'm²', sqft: 'sq ft', sqyd: 'sq yd' }

export function lengthUnitFor(system: UnitSystem): LengthUnit {
  if (typeof system === 'object') return system.length
  return system === 'imperial' ? 'ft-in' : 'm'
}

export function areaUnitFor(system: UnitSystem): AreaUnit {
  if (typeof system === 'object') return system.area
  return system === 'imperial' ? 'sqft' : 'sqm'
}

/** True when lengths are shown in feet and inches (or feet, or inches). */
export function isImperialSystem(system: UnitSystem): boolean {
  const unit = lengthUnitFor(system)
  return unit === 'ft-in' || unit === 'ft' || unit === 'in'
}

/** Formatting options that come with the display setting (the project's inch fraction). */
export function lengthFormatFor(system: UnitSystem): LengthFormat {
  return typeof system === 'object' && system.inchFraction > 1
    ? { inchFraction: system.inchFraction }
    : {}
}

/** Metres as a number in `unit`; `ft-in` gives decimal feet. */
export function lengthToUnit(metres: number, unit: LengthUnit): number {
  return metres / METRES_PER[unit === 'ft-in' ? 'ft' : unit]
}

export type LengthFormat = {
  /** Decimal units: places to round to; trailing zeros are dropped. */
  decimals?: number
  /** `ft-in`: round to 1/n inch (1 = whole inches, 2 = ½", 4 = ¼", 8, 16). */
  inchFraction?: number
}

/** `formatLength(3.2004, 'ft-in')` → `10'6"`; `formatLength(3.2, 'm')` → `3.2m`. */
export function formatLength(metres: number, unit: LengthUnit, format: LengthFormat = {}): string {
  if (unit === 'ft-in') return formatFeetInches(metres, format.inchFraction ?? 1)
  const value = metres / METRES_PER[unit]
  const rounded = Number.parseFloat(value.toFixed(format.decimals ?? LENGTH_DECIMALS[unit]))
  return `${rounded}${LENGTH_SUFFIX[unit]}`
}

function formatFeetInches(metres: number, inchFraction: number): string {
  const fraction = Math.max(1, Math.round(inchFraction))
  const steps = Math.round((Math.abs(metres) / METRES_PER.in) * fraction)
  const feet = Math.floor(steps / (12 * fraction))
  const rest = steps - feet * 12 * fraction
  const inches = Math.floor(rest / fraction)
  const numerator = rest - inches * fraction
  const sign = metres < 0 && steps > 0 ? '-' : ''
  if (numerator === 0) return `${sign}${feet}'${inches}"`
  const divisor = greatestCommonDivisor(numerator, fraction)
  return `${sign}${feet}'${inches} ${numerator / divisor}/${fraction / divisor}"`
}

function greatestCommonDivisor(a: number, b: number): number {
  return b === 0 ? a : greatestCommonDivisor(b, a % b)
}

/**
 * `formatArea(12.5, 'sqft')` → `135 sq ft`. Without `decimals`, values under 10 get one
 * decimal place and larger values none.
 */
export function formatArea(squareMetres: number, unit: AreaUnit, decimals?: number): string {
  const value = squareMetres / SQUARE_METRES_PER[unit]
  return `${value.toFixed(decimals ?? (Math.abs(value) < 10 ? 1 : 0))} ${AREA_SUFFIX[unit]}`
}

// ─── Parsing ─────────────────────────────────────────────────────────

const UNIT_WORDS: Record<string, DecimalLengthUnit> = {
  ft: 'ft',
  foot: 'ft',
  feet: 'ft',
  in: 'in',
  inch: 'in',
  inches: 'in',
  m: 'm',
  meter: 'm',
  meters: 'm',
  metre: 'm',
  metres: 'm',
  cm: 'cm',
  centimeter: 'cm',
  centimeters: 'cm',
  centimetre: 'cm',
  centimetres: 'cm',
  mm: 'mm',
  millimeter: 'mm',
  millimeters: 'mm',
  millimetre: 'mm',
  millimetres: 'mm',
}

const FEET_MARKS = new Set(["'", '′', '’'])
const INCH_MARKS = new Set(['"', '″', '”', '“'])

type Token =
  | { kind: 'number'; value: number; isInteger: boolean }
  | { kind: 'unit'; unit: DecimalLengthUnit }
  | { kind: 'op'; op: '+' | '-' | '*' | '/' | '(' | ')' }
  // The hyphen in architectural `10'-6"`: joins feet and inches, or subtracts.
  | { kind: 'feet-hyphen' }

const DECIMAL = /^(?:\d+(?:\.\d*)?|\.\d+)/
// `1/2` is one number; `12/2.5` and `12 / 2` divide.
const FRACTION_TAIL = /^\/(\d+)(?![\d.])/

function tokenize(text: string): Token[] | null {
  const tokens: Token[] = []
  let i = 0
  while (i < text.length) {
    const char = text[i]!
    if (/\s/.test(char)) {
      i++
      continue
    }
    const decimal = DECIMAL.exec(text.slice(i))?.[0]
    if (decimal) {
      const isWhole = /^\d+$/.test(decimal)
      const fraction = isWhole ? FRACTION_TAIL.exec(text.slice(i + decimal.length)) : null
      const value = fraction ? Number(decimal) / Number(fraction[1]) : Number(decimal)
      const previous = tokens.at(-1)
      // Mixed number: `6 1/2`.
      if (
        fraction &&
        previous?.kind === 'number' &&
        previous.isInteger &&
        /\s/.test(text[i - 1]!)
      ) {
        previous.value += value
        previous.isInteger = false
      } else {
        tokens.push({ kind: 'number', value, isInteger: isWhole && !fraction })
      }
      i += decimal.length + (fraction?.[0].length ?? 0)
      continue
    }
    if (text.startsWith("''", i)) {
      tokens.push({ kind: 'unit', unit: 'in' })
      i += 2
      continue
    }
    if (FEET_MARKS.has(char)) {
      tokens.push({ kind: 'unit', unit: 'ft' })
      i++
      continue
    }
    if (INCH_MARKS.has(char)) {
      tokens.push({ kind: 'unit', unit: 'in' })
      i++
      continue
    }
    const word = /^[a-z]+/i.exec(text.slice(i))?.[0]
    if (word) {
      const unit = UNIT_WORDS[word.toLowerCase()]
      if (!unit) return null
      tokens.push({ kind: 'unit', unit })
      i += word.length
      continue
    }
    if (char === '-' || char === '−') {
      const previous = tokens.at(-1)
      const joinsFeet =
        previous?.kind === 'unit' &&
        previous.unit === 'ft' &&
        !/\s/.test(text[i - 1]!) &&
        /[\d.]/.test(text[i + 1] ?? '')
      tokens.push(joinsFeet ? { kind: 'feet-hyphen' } : { kind: 'op', op: '-' })
      i++
      continue
    }
    if (char === '+' || char === '*' || char === '/' || char === '(' || char === ')') {
      tokens.push({ kind: 'op', op: char })
      i++
      continue
    }
    if (char === '×') {
      tokens.push({ kind: 'op', op: '*' })
      i++
      continue
    }
    return null
  }
  return tokens
}

/** A length in metres, or a plain number that takes the default unit if it ends up alone. */
type Quantity = { value: number; isLength: boolean }

class ParseError extends Error {}

/**
 * Parses what someone typed into a length, in metres. Returns `null` if it isn't one.
 *
 * Accepts `10'6"`, `10' 6 1/2"`, `10'-6"`, `5'6`, `10ft 6in`, `3.2m`, `320 cm`, `1m 20cm`,
 * and arithmetic: `12' + 6"`, `3m - 20cm`, `(12' + 6") / 2`, `3 * 1.2m`.
 * A bare number is in `defaultUnit` (`ft-in` → feet): `12` → 12 ft, `12' + 6` → 18 ft.
 * `10'-6"` is 10 ft 6 in, as on drawings; `10' - 6"` (with spaces) subtracts.
 */
export function parseLength(text: string, defaultUnit: LengthUnit): number | null {
  const tokens = tokenize(text)
  if (!tokens || tokens.length === 0) return null
  const metresPerBareNumber = METRES_PER[defaultUnit === 'ft-in' ? 'ft' : defaultUnit]
  let position = 0
  const peek = () => tokens[position]
  const isOp = (op: string) => {
    const token = peek()
    return token?.kind === 'op' && token.op === op
  }

  const asLength = (quantity: Quantity) =>
    quantity.isLength ? quantity.value : quantity.value * metresPerBareNumber

  const expression = (): Quantity => {
    let left = term()
    for (;;) {
      const token = peek()
      const subtract = token?.kind === 'feet-hyphen' || isOp('-')
      if (!subtract && !isOp('+')) return left
      position++
      const right = term()
      if (!left.isLength && !right.isLength) {
        left = {
          value: subtract ? left.value - right.value : left.value + right.value,
          isLength: false,
        }
      } else {
        const a = asLength(left)
        const b = asLength(right)
        left = { value: subtract ? a - b : a + b, isLength: true }
      }
    }
  }

  const term = (): Quantity => {
    let left = unary()
    while (isOp('*') || isOp('/')) {
      const divide = isOp('/')
      position++
      const right = unary()
      if (divide) {
        if (right.value === 0 || (right.isLength && !left.isLength)) throw new ParseError()
        left = { value: left.value / right.value, isLength: left.isLength && !right.isLength }
      } else {
        if (left.isLength && right.isLength) throw new ParseError()
        left = { value: left.value * right.value, isLength: left.isLength || right.isLength }
      }
    }
    return left
  }

  const unary = (): Quantity => {
    if (isOp('-')) {
      position++
      const operand = unary()
      return { value: -operand.value, isLength: operand.isLength }
    }
    if (isOp('+')) {
      position++
      return unary()
    }
    return primary()
  }

  const primary = (): Quantity => {
    if (isOp('(')) {
      position++
      const inner = expression()
      if (!isOp(')')) throw new ParseError()
      position++
      return inner
    }
    return measure()
  }

  // Adjacent parts add up: `10' 6"`, `1m 20cm`. A bare number after feet is inches: `5'6`.
  const measure = (): Quantity => {
    let total: Quantity | null = null
    let lastUnit: DecimalLengthUnit | null = null
    for (;;) {
      let token = peek()
      if (token?.kind === 'feet-hyphen') {
        const next = tokens[position + 2]
        const joinsInches = next?.kind !== 'unit' || next.unit === 'in'
        if (lastUnit !== 'ft' || !joinsInches) break
        position++
        token = peek()
      }
      if (token?.kind !== 'number') break
      position++
      const unitToken = peek()
      let unit: DecimalLengthUnit | null = null
      if (unitToken?.kind === 'unit') {
        unit = unitToken.unit
        position++
      } else if (lastUnit === 'ft') {
        unit = 'in'
      }
      if (total && (!total.isLength || !unit)) throw new ParseError()
      const part: Quantity = unit
        ? { value: token.value * METRES_PER[unit], isLength: true }
        : { value: token.value, isLength: false }
      total = total ? { value: total.value + part.value, isLength: true } : part
      lastUnit = unit
    }
    if (!total) throw new ParseError()
    return total
  }

  try {
    const result = expression()
    if (position !== tokens.length) return null
    const metres = asLength(result)
    return Number.isFinite(metres) ? metres : null
  } catch (error) {
    if (error instanceof ParseError) return null
    throw error
  }
}

/** Parses a typed angle in degrees (`90`, `22.5°`, `45 deg`) into radians; `null` if it isn't one. */
export function parseAngle(text: string): number | null {
  const match = /^\s*(\d+(?:\.\d*)?|\.\d+)\s*(?:°|deg)?\s*$/i.exec(text)
  return match ? (Number(match[1]) * Math.PI) / 180 : null
}
