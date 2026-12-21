import { describe, expect, test } from 'bun:test'
import {
  formatHex,
  parseCssColour,
  printInk,
  relativeLuminance,
  shouldInvertForPrint,
} from './print-ink'

describe('parseCssColour', () => {
  test('reads the forms the plan actually emits', () => {
    expect(parseCssColour('#fff')).toEqual({ r: 255, g: 255, b: 255 })
    expect(parseCssColour('#0b0f14')).toEqual({ r: 11, g: 15, b: 20 })
    expect(parseCssColour('#3b82f680')).toEqual({ r: 59, g: 130, b: 246 })
    expect(parseCssColour('rgb(16, 185, 129)')).toEqual({ r: 16, g: 185, b: 129 })
    expect(parseCssColour('rgba(0, 0, 0, 0.4)')).toEqual({ r: 0, g: 0, b: 0 })
  })

  test('returns null for anything it cannot read', () => {
    expect(parseCssColour('rebeccapurple')).toBe(null)
    expect(parseCssColour('url(#hatch)')).toBe(null)
    expect(parseCssColour('')).toBe(null)
  })

  test('round-trips through hex', () => {
    expect(formatHex({ r: 11, g: 15, b: 20 })).toBe('#0b0f14')
  })
})

describe('luminance', () => {
  test('runs from black to white', () => {
    expect(relativeLuminance({ r: 0, g: 0, b: 0 })).toBe(0)
    expect(relativeLuminance({ r: 255, g: 255, b: 255 })).toBeCloseTo(1, 10)
  })

  test('decides whether a surface needs flipping for paper', () => {
    expect(shouldInvertForPrint('#0b0f14')).toBe(true)
    expect(shouldInvertForPrint('#ffffff')).toBe(false)
    expect(shouldInvertForPrint('#f5f5f4')).toBe(false)
    // Unreadable surface: leave the drawing alone rather than guess.
    expect(shouldInvertForPrint('var(--surface)')).toBe(false)
  })
})

describe('printInk', () => {
  const stroke = { invert: true, mono: false, role: 'stroke' } as const

  test('a white line on a dark screen becomes a black line on paper', () => {
    expect(printInk('#ffffff', stroke)).toBe('#000000')
    expect(printInk('#000000', stroke)).toBe('#ffffff')
  })

  test('hue survives the flip, so a blue zone still prints blue', () => {
    const inked = parseCssColour(printInk('#3b82f6', { ...stroke, role: 'fill' }))
    expect(inked).not.toBe(null)
    if (!inked) return
    expect(inked.b).toBeGreaterThan(inked.r)
    expect(inked.b).toBeGreaterThan(inked.g)
    // A mid-light blue on a dark screen flips darker, which is what a
    // white sheet needs: the same blue, now readable as ink.
    expect(relativeLuminance(inked)).toBeLessThan(relativeLuminance({ r: 59, g: 130, b: 246 }))
  })

  test('leaves alone what it cannot re-ink', () => {
    expect(printInk('none', stroke)).toBe('none')
    expect(printInk('transparent', stroke)).toBe('transparent')
    expect(printInk('url(#wall-hatch)', stroke)).toBe('url(#wall-hatch)')
    expect(printInk('currentColor', stroke)).toBe('currentColor')
  })

  test('a mono sheet draws every line in black', () => {
    expect(printInk('#3b82f6', { invert: false, mono: true, role: 'stroke' })).toBe('#000000')
    expect(printInk('#ffffff', { invert: false, mono: true, role: 'stroke' })).toBe('#000000')
  })

  test('a mono sheet keeps dark fills solid and drops pale ones to paper', () => {
    const mono = { invert: false, mono: true, role: 'fill' } as const
    expect(printInk('#1f2937', mono)).toBe('#000000')
    expect(printInk('#f3f4f6', mono)).toBe('#ffffff')
  })

  test('without inversion the screen colour is kept as it is', () => {
    expect(printInk('#10b981', { invert: false, mono: false, role: 'stroke' })).toBe('#10b981')
  })
})
