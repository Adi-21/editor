import { describe, expect, test } from 'bun:test'
import {
  areaUnitFor,
  formatArea,
  formatLength,
  lengthToUnit,
  lengthUnitFor,
  parseAngle,
  parseLength,
} from './units'

const FT = 0.3048
const IN = 0.0254

describe('formatLength', () => {
  test('ft-in rounds to whole inches and carries 12" into a foot', () => {
    expect(formatLength(10 * FT + 6 * IN, 'ft-in')).toBe(`10'6"`)
    expect(formatLength(0.5, 'ft-in')).toBe(`1'8"`)
    expect(formatLength(12 * FT - 0.2 * IN, 'ft-in')).toBe(`12'0"`)
    expect(formatLength(0, 'ft-in')).toBe(`0'0"`)
    expect(formatLength(-(3 * FT + 6 * IN), 'ft-in')).toBe(`-3'6"`)
    expect(formatLength(-0.1 * IN, 'ft-in')).toBe(`0'0"`)
  })

  test('ft-in with fractional inches, reduced', () => {
    expect(formatLength(10 * FT + 6.5 * IN, 'ft-in', { inchFraction: 2 })).toBe(`10'6 1/2"`)
    expect(formatLength(10 * FT + 6.5 * IN, 'ft-in', { inchFraction: 4 })).toBe(`10'6 1/2"`)
    expect(formatLength(10 * FT + 6.75 * IN, 'ft-in', { inchFraction: 4 })).toBe(`10'6 3/4"`)
    expect(formatLength(10 * FT + 6.75 * IN, 'ft-in', { inchFraction: 2 })).toBe(`10'7"`)
    expect(formatLength(11.99 * IN, 'ft-in', { inchFraction: 16 })).toBe(`1'0"`)
  })

  test('decimal units drop trailing zeros', () => {
    expect(formatLength(3.2, 'm')).toBe('3.2m')
    expect(formatLength(3.14159, 'm')).toBe('3.14m')
    expect(formatLength(3.14159, 'm', { decimals: 3 })).toBe('3.142m')
    expect(formatLength(3, 'm')).toBe('3m')
    expect(formatLength(3.2, 'cm')).toBe('320cm')
    expect(formatLength(3.2, 'mm')).toBe('3200mm')
    expect(formatLength(10.5 * FT, 'ft')).toBe(`10.5'`)
    expect(formatLength(6.5 * IN, 'in')).toBe(`6.5"`)
    expect(formatLength(-0.001, 'm')).toBe('0m')
  })

  test('display unit per system', () => {
    expect(lengthUnitFor('metric')).toBe('m')
    expect(lengthUnitFor('imperial')).toBe('ft-in')
    expect(lengthToUnit(3 * FT, 'ft-in')).toBeCloseTo(3)
    expect(lengthToUnit(3, 'cm')).toBeCloseTo(300)
  })
})

describe('formatArea', () => {
  test('converts and picks places by size unless told', () => {
    expect(formatArea(12.5, 'sqm')).toBe('13 m²')
    expect(formatArea(7.25, 'sqm')).toBe('7.3 m²')
    expect(formatArea(12.5, 'sqm', 2)).toBe('12.50 m²')
    expect(formatArea(100 * FT * FT, 'sqft')).toBe('100 sq ft')
    expect(formatArea(12.5, 'sqft')).toBe('135 sq ft')
    expect(formatArea(9 * FT * FT, 'sqyd')).toBe('1.0 sq yd')
    expect(formatArea(30 * 40 * FT * FT, 'sqyd')).toBe('133 sq yd')
  })

  test('display unit per system', () => {
    expect(areaUnitFor('metric')).toBe('sqm')
    expect(areaUnitFor('imperial')).toBe('sqft')
  })
})

describe('parseLength', () => {
  const cases: Array<[string, number]> = [
    [`10'6"`, 10 * FT + 6 * IN],
    [`10' 6"`, 10 * FT + 6 * IN],
    [`10'-6"`, 10 * FT + 6 * IN],
    [`10'-6`, 10 * FT + 6 * IN],
    [`5'6`, 5 * FT + 6 * IN],
    [`10' 6 1/2"`, 10 * FT + 6.5 * IN],
    [`1/2"`, 0.5 * IN],
    [`6''`, 6 * IN],
    [`10′6″`, 10 * FT + 6 * IN],
    [`10’6”`, 10 * FT + 6 * IN],
    ['10ft 6in', 10 * FT + 6 * IN],
    ['10 feet 6 inches', 10 * FT + 6 * IN],
    ['3.2m', 3.2],
    ['3.2 M', 3.2],
    ['320 cm', 3.2],
    ['3200mm', 3.2],
    ['1m 20cm', 1.2],
    ['2 metres', 2],
    ['.5m', 0.5],
    [`12' + 6"`, 12 * FT + 6 * IN],
    [`10' - 6"`, 9 * FT + 6 * IN],
    [`10'-6' `, 4 * FT],
    ['3m - 20cm', 2.8],
    ['3m − 20cm', 2.8],
    [`(12' + 6") / 2`, 6 * FT + 3 * IN],
    ['3 * 1.2m', 3.6],
    ['1.2m × 3', 3.6],
    [`12'/2`, 6 * FT],
    ['12m/2.5', 4.8],
    ['3m / 2', 1.5],
    [`-3'6"`, -(3 * FT + 6 * IN)],
    ['-1.5m', -1.5],
    ['2m * -1', -2],
    ['  3.2m  ', 3.2],
  ]
  for (const [text, metres] of cases) {
    test(text, () => {
      expect(parseLength(text, 'm')).toBeCloseTo(metres, 9)
    })
  }

  test('a bare number takes the default unit', () => {
    expect(parseLength('3.2', 'm')).toBeCloseTo(3.2, 9)
    expect(parseLength('320', 'cm')).toBeCloseTo(3.2, 9)
    expect(parseLength('12', 'ft-in')).toBeCloseTo(12 * FT, 9)
    expect(parseLength('12', 'ft')).toBeCloseTo(12 * FT, 9)
    expect(parseLength('6 1/2', 'in')).toBeCloseTo(6.5 * IN, 9)
    expect(parseLength(`12' + 6`, 'ft-in')).toBeCloseTo(18 * FT, 9)
    expect(parseLength('2 + 3', 'm')).toBeCloseTo(5, 9)
    expect(parseLength('10 / 4', 'm')).toBeCloseTo(2.5, 9)
    expect(parseLength('6m / 2m', 'ft')).toBeCloseTo(3 * FT, 9)
  })

  const invalid = [
    '',
    '   ',
    'abc',
    '3.2x',
    '3 kg',
    '2 3',
    '3m 2',
    '2 3m',
    '3m * 2m',
    '2 / 3m',
    '12/2.5m',
    '3m / 0',
    '(3m',
    '3m)',
    '3m +',
    '* 3m',
    '1/0',
    '1e3',
  ]
  for (const text of invalid) {
    test(`rejects ${JSON.stringify(text)}`, () => {
      expect(parseLength(text, 'm')).toBeNull()
    })
  }

  test('round-trips formatted lengths', () => {
    for (const metres of [0, 0.3, 1.234, 3.2004, 12.7, 45.72]) {
      const imperial = parseLength(formatLength(metres, 'ft-in', { inchFraction: 16 }), 'm')
      expect(Math.abs((imperial ?? Number.NaN) - metres)).toBeLessThanOrEqual(IN / 32 + 1e-12)
      expect(parseLength(formatLength(metres, 'm', { decimals: 4 }), 'ft')).toBeCloseTo(metres, 4)
    }
  })
})

describe('parseAngle', () => {
  test('reads degrees, with or without a sign', () => {
    expect(parseAngle('90')).toBeCloseTo(Math.PI / 2, 12)
    expect(parseAngle('22.5°')).toBeCloseTo(Math.PI / 8, 12)
    expect(parseAngle(' 45 deg ')).toBeCloseTo(Math.PI / 4, 12)
    expect(parseAngle('0')).toBe(0)
  })

  for (const text of ['', '-90', '90m', '1.2.3', '°', 'ninety']) {
    test(`rejects ${JSON.stringify(text)}`, () => {
      expect(parseAngle(text)).toBeNull()
    })
  }
})
