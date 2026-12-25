import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'

// The theme's pairings: white text only on these, bark text on those. Each must reach 4.5:1.
const css = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8')
const token = (name: string) => {
  const hex = css.match(new RegExp(`--ms-${name}:\\s*(#[0-9a-f]{6})`, 'i'))?.[1]
  if (!hex) throw new Error(`no --ms-${name}`)
  return hex
}
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi! + 0.05) / (lo! + 0.05)
}

describe('text contrast (theme: 4.5 or more)', () => {
  for (const bg of ['bark', 'walnut', 'walnut-dark', 'leaf', 'brick', 'blueprint']) {
    test(`white on ${bg}`, () =>
      expect(contrast(token('white'), token(bg))).toBeGreaterThanOrEqual(4.5))
  }
  for (const bg of ['plaster', 'ply', 'light-oak', 'amber', 'white']) {
    test(`bark on ${bg}`, () =>
      expect(contrast(token('bark'), token(bg))).toBeGreaterThanOrEqual(4.5))
  }
  for (const bg of ['plaster', 'white', 'ply']) {
    test(`soft text on ${bg}`, () =>
      expect(contrast(token('text-soft'), token(bg))).toBeGreaterThanOrEqual(4.5))
    test(`walnut links on ${bg}`, () =>
      expect(contrast(token('walnut'), token(bg))).toBeGreaterThanOrEqual(4.5))
  }
})
