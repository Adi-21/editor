import { describe, expect, test } from 'bun:test'
import {
  drawingAreaMm,
  drawingSizeMm,
  fitScaleDenominator,
  formatSheetDate,
  formatSheetScale,
  metresPerMm,
  paperSizeMm,
  printLineWidthMm,
  printTextHeightMm,
  resolveSheetLayout,
  SHEET_SCALE_DENOMINATORS,
  titleBlockMm,
} from './sheet-layout'

describe('paper', () => {
  test('A4 and A3 are the ISO sizes, and landscape swaps them', () => {
    expect(paperSizeMm('A4', 'portrait')).toEqual({ width: 210, height: 297 })
    expect(paperSizeMm('A4', 'landscape')).toEqual({ width: 297, height: 210 })
    expect(paperSizeMm('A3', 'portrait')).toEqual({ width: 297, height: 420 })
    expect(paperSizeMm('A3', 'landscape')).toEqual({ width: 420, height: 297 })
  })

  test('the drawing area and the title block share the width inside the margins', () => {
    const area = drawingAreaMm('A4', 'portrait')
    const block = titleBlockMm('A4', 'portrait')

    expect(area.x).toBe(block.x)
    expect(area.width).toBe(block.width)
    expect(area.width).toBe(210 - 24)
  })

  test('the title block sits at the foot of the sheet, clear of the drawing', () => {
    const area = drawingAreaMm('A4', 'portrait')
    const block = titleBlockMm('A4', 'portrait')

    expect(block.y).toBeGreaterThan(area.y + area.height)
    expect(block.y + block.height).toBe(297 - 12)
  })
})

describe('scale', () => {
  test('1:50 puts twenty millimetres of paper on a metre of building', () => {
    expect(metresPerMm(50)).toBeCloseTo(0.05, 10)
    expect(drawingSizeMm({ width: 1, height: 1 }, 50)).toEqual({ width: 20, height: 20 })
    expect(drawingSizeMm({ width: 10, height: 8 }, 100)).toEqual({ width: 100, height: 80 })
  })

  test('fit picks the largest standard scale that still fits the page', () => {
    // The 30 x 40 ft plot starter: 9.14 x 12.19 m of land.
    const plot = { width: 9.144, height: 12.192 }
    const a4 = drawingAreaMm('A4', 'portrait')

    // 1:50 would need 244 mm of height in a 241 mm area — just over.
    expect(drawingSizeMm(plot, 50).height).toBeGreaterThan(a4.height)
    expect(fitScaleDenominator(plot, a4)).toBe(75)

    // The same plot has room to spare on A3.
    expect(fitScaleDenominator(plot, drawingAreaMm('A3', 'portrait'))).toBe(50)
  })

  test('fit only ever returns a scale from the issued list', () => {
    const fitted = fitScaleDenominator(
      { width: 17.3, height: 11.1 },
      drawingAreaMm('A4', 'landscape'),
    )
    expect(SHEET_SCALE_DENOMINATORS).toContain(fitted as never)
  })

  test('a site too large for 1:1000 has no fitting scale', () => {
    expect(fitScaleDenominator({ width: 2000, height: 10 }, drawingAreaMm('A3', 'landscape'))).toBe(
      null,
    )
  })
})

describe('resolveSheetLayout', () => {
  const plot = { width: 9.144, height: 12.192 }

  test('centres the drawing in the drawing area', () => {
    const layout = resolveSheetLayout({
      content: plot,
      paper: 'A3',
      orientation: 'portrait',
      scale: 50,
    })

    expect(layout.drawing.x + layout.drawing.width / 2).toBeCloseTo(
      layout.drawingArea.x + layout.drawingArea.width / 2,
      10,
    )
    expect(layout.drawing.y + layout.drawing.height / 2).toBeCloseTo(
      layout.drawingArea.y + layout.drawingArea.height / 2,
      10,
    )
  })

  test('reports an overflow instead of silently clipping, and names the scale that fits', () => {
    const layout = resolveSheetLayout({
      content: plot,
      paper: 'A4',
      orientation: 'portrait',
      scale: 50,
    })

    expect(layout.fits).toBe(false)
    expect(layout.scaleDenominator).toBe(50)
    expect(layout.suggestedDenominator).toBe(75)
  })

  test('fit resolves to a real scale that the sheet can state', () => {
    const layout = resolveSheetLayout({
      content: plot,
      paper: 'A4',
      orientation: 'portrait',
      scale: 'fit',
    })

    expect(layout.scaleDenominator).toBe(75)
    expect(layout.fits).toBe(true)
    expect(formatSheetScale(layout.scaleDenominator)).toBe('1:75')
  })

  test('fit falls back to the coarsest scale when nothing fits', () => {
    const layout = resolveSheetLayout({
      content: { width: 2000, height: 2000 },
      paper: 'A4',
      orientation: 'portrait',
      scale: 'fit',
    })

    expect(layout.scaleDenominator).toBe(1000)
    expect(layout.fits).toBe(false)
    expect(layout.suggestedDenominator).toBe(null)
  })

  test('an empty level still produces a sheet', () => {
    const layout = resolveSheetLayout({
      content: { width: 0, height: 0 },
      paper: 'A4',
      orientation: 'portrait',
      scale: 'fit',
    })

    expect(layout.drawing.width).toBeGreaterThan(0)
    expect(layout.drawing.height).toBeGreaterThan(0)
    expect(layout.fits).toBe(true)
  })

  test('the drawing never leaves the drawing area when it fits', () => {
    for (const paper of ['A4', 'A3'] as const) {
      for (const orientation of ['portrait', 'landscape'] as const) {
        const layout = resolveSheetLayout({ content: plot, paper, orientation, scale: 'fit' })
        expect(layout.drawing.x).toBeGreaterThanOrEqual(layout.drawingArea.x)
        expect(layout.drawing.y).toBeGreaterThanOrEqual(layout.drawingArea.y)
        expect(layout.drawing.x + layout.drawing.width).toBeLessThanOrEqual(
          layout.drawingArea.x + layout.drawingArea.width + 1e-9,
        )
        expect(layout.drawing.y + layout.drawing.height).toBeLessThanOrEqual(
          layout.drawingArea.y + layout.drawingArea.height + 1e-9,
        )
      }
    }
  })
})

describe('sheet text', () => {
  test('the date reads the same wherever the browser is set', () => {
    expect(formatSheetDate(new Date(2026, 11, 16))).toBe('16 Dec 2026')
    expect(formatSheetDate(new Date(2027, 0, 1))).toBe('1 Jan 2027')
  })

  test('line weights keep the plan hierarchy inside printable bounds', () => {
    expect(printLineWidthMm(1)).toBeCloseTo(0.25, 10)
    expect(printLineWidthMm(2)).toBeGreaterThan(printLineWidthMm(1))
    expect(printLineWidthMm(40)).toBe(0.7)
    expect(printLineWidthMm(0)).toBe(0.18)
  })

  test('text never prints too small to read', () => {
    expect(printTextHeightMm(11)).toBeCloseTo(2.86, 10)
    expect(printTextHeightMm(1)).toBe(2.2)
    expect(printTextHeightMm(100)).toBe(5)
  })
})
