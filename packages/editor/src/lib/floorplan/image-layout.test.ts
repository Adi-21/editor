import { describe, expect, test } from 'bun:test'
import {
  findImagePreset,
  IMAGE_PRESETS,
  imageFileName,
  imageLineWidthPx,
  imageTextHeightPx,
  resolveImageLayout,
} from './image-layout'

const wide = { width: 16, height: 9 }
const tall = { width: 9, height: 16 }

describe('the presets', () => {
  test('are the sizes the places people send a plan to accept', () => {
    expect(findImagePreset('instagram-post')).toMatchObject({ width: 1080, height: 1350 })
    expect(findImagePreset('instagram-square')).toMatchObject({ width: 1080, height: 1080 })
    expect(findImagePreset('instagram-story')).toMatchObject({ width: 1080, height: 1920 })
    expect(findImagePreset('whatsapp')).toMatchObject({ width: 1600, fit: 'longest-edge' })
  })

  test('send photos as JPEG and keep one lossless option', () => {
    const formats = new Map(IMAGE_PRESETS.map((preset) => [preset.id, preset.format]))
    expect(formats.get('whatsapp')).toBe('jpeg')
    expect(formats.get('instagram-story')).toBe('jpeg')
    expect(formats.get('hi-res')).toBe('png')
  })

  test('have unique ids', () => {
    expect(new Set(IMAGE_PRESETS.map((p) => p.id)).size).toBe(IMAGE_PRESETS.length)
  })
})

describe('a fixed frame', () => {
  const preset = findImagePreset('instagram-post')

  test('is exactly the size the platform publishes', () => {
    const layout = resolveImageLayout({ content: wide, preset, caption: false })
    expect(layout.canvas).toEqual({ width: 1080, height: 1350 })
  })

  test('keeps the plan inside its margins', () => {
    const layout = resolveImageLayout({ content: wide, preset, caption: false })
    const margin = Math.round(1080 * 0.06)

    expect(layout.drawing.x).toBeGreaterThanOrEqual(margin - 0.5)
    expect(layout.drawing.y).toBeGreaterThanOrEqual(margin - 0.5)
    expect(layout.drawing.x + layout.drawing.width).toBeLessThanOrEqual(1080 - margin + 0.5)
    expect(layout.drawing.y + layout.drawing.height).toBeLessThanOrEqual(1350 - margin + 0.5)
  })

  test('never distorts the plan', () => {
    for (const content of [wide, tall, { width: 4, height: 4 }]) {
      const layout = resolveImageLayout({ content, preset, caption: true })
      expect(layout.drawing.width / layout.drawing.height).toBeCloseTo(
        content.width / content.height,
        6,
      )
    }
  })

  test('centres the plan across the frame', () => {
    const layout = resolveImageLayout({ content: wide, preset, caption: false })
    expect(layout.drawing.x + layout.drawing.width / 2).toBeCloseTo(540, 6)
  })

  test('a wide plan is limited by the width, a tall one by the height', () => {
    const wideLayout = resolveImageLayout({ content: wide, preset, caption: false })
    const tallLayout = resolveImageLayout({ content: tall, preset, caption: false })
    const margin = Math.round(1080 * 0.06)

    expect(wideLayout.drawing.width).toBeCloseTo(1080 - margin * 2, 6)
    expect(tallLayout.drawing.height).toBeCloseTo(1350 - margin * 2, 6)
  })

  test('a caption takes room from the drawing, not from the page', () => {
    const without = resolveImageLayout({ content: wide, preset, caption: false })
    const withCaption = resolveImageLayout({ content: wide, preset, caption: true })

    expect(withCaption.canvas).toEqual(without.canvas)
    expect(withCaption.caption).not.toBe(null)
    expect(withCaption.drawing.y + withCaption.drawing.height).toBeLessThan(
      (withCaption.caption?.baseline ?? 0) - 10,
    )
  })
})

describe('a frame cut to the plan', () => {
  const preset = findImagePreset('whatsapp')

  test('caps the long side and keeps the shape', () => {
    const layout = resolveImageLayout({ content: wide, preset, caption: false })

    expect(layout.canvas.width).toBe(1600)
    expect(layout.canvas.height).toBeLessThan(1600)
    expect(layout.canvas.width / layout.canvas.height).toBeGreaterThan(1)
  })

  test('caps the long side whichever way the plan lies', () => {
    const layout = resolveImageLayout({ content: tall, preset, caption: false })

    expect(layout.canvas.height).toBe(1600)
    expect(layout.canvas.width).toBeLessThan(1600)
  })

  test('a caption makes the frame taller rather than squeezing the plan', () => {
    const without = resolveImageLayout({ content: wide, preset, caption: false })
    const withCaption = resolveImageLayout({ content: wide, preset, caption: true })

    expect(withCaption.drawing.width).toBeCloseTo(without.drawing.width, 6)
    expect(withCaption.canvas.height).toBeGreaterThan(without.canvas.height)
  })
})

describe('scaling what was drawn for a screen', () => {
  test('a pixel of plan is a real distance in the image', () => {
    const layout = resolveImageLayout({
      content: { width: 16, height: 9 },
      preset: findImagePreset('whatsapp'),
      caption: false,
    })
    expect(layout.metresPerPixel * layout.drawing.width).toBeCloseTo(16, 6)
  })

  test('line weights grow with the image and stay within bounds', () => {
    expect(imageLineWidthPx(1, 1200)).toBeCloseTo(1.2, 6)
    expect(imageLineWidthPx(1, 3000)).toBeCloseTo(2.5, 6)
    expect(imageLineWidthPx(2, 3000)).toBeGreaterThan(imageLineWidthPx(1, 3000))
    expect(imageLineWidthPx(40, 3000)).toBe(8)
    expect(imageLineWidthPx(0, 1080)).toBe(1.2)
  })

  test('text never prints too small to read on a phone', () => {
    // 11px of screen text on a 1080 image would be 9.9px — under the
    // floor, so it comes back as the floor.
    expect(imageTextHeightPx(11, 1080)).toBe(14)
    expect(imageTextHeightPx(11, 3000)).toBeCloseTo(27.5, 6)
    expect(imageTextHeightPx(200, 1080)).toBe(64)
  })
})

describe('file names', () => {
  test('say what the image is and where it is going', () => {
    expect(imageFileName('Villa (G+1)', 'Level 0', findImagePreset('whatsapp'))).toBe(
      'villa-g-1-level-0-whatsapp.jpg',
    )
    expect(imageFileName('', 'Level 0', findImagePreset('hi-res'))).toBe(
      'floor-plan-level-0-hi-res.png',
    )
  })
})
