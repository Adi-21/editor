import { describe, expect, test } from 'bun:test'
import { formatArea, formatGap, formatLength } from './units'

describe('units (theme: 4.60 m, 18.4 m²)', () => {
  test('lengths keep two decimals', () => {
    expect(formatLength(4.6)).toBe('4.60 m')
    expect(formatLength(12)).toBe('12.00 m')
  })
  test('areas keep one decimal', () => {
    expect(formatArea(18.4)).toBe('18.4 m²')
    expect(formatArea(108)).toBe('108 m²')
  })
  test('gaps under a metre read in centimetres', () => {
    expect(formatGap(0.53)).toBe('53 cm')
    expect(formatGap(1.2)).toBe('1.20 m')
  })
})
