import { describe, expect, test } from 'bun:test'
import { parseIfMatchVersion } from './if-match'

describe('parseIfMatchVersion', () => {
  test('reads strong, weak and bare forms', () => {
    expect(parseIfMatchVersion('"3"')).toBe(3)
    expect(parseIfMatchVersion('W/"3"')).toBe(3)
    expect(parseIfMatchVersion('3')).toBe(3)
    expect(parseIfMatchVersion('  "12" ')).toBe(12)
  })

  test('treats absent, wildcard and nonsense as "no expectation"', () => {
    expect(parseIfMatchVersion(null)).toBeUndefined()
    expect(parseIfMatchVersion('')).toBeUndefined()
    expect(parseIfMatchVersion('*')).toBeUndefined()
    expect(parseIfMatchVersion('"abc"')).toBeUndefined()
    expect(parseIfMatchVersion('"1.5"')).toBeUndefined()
    expect(parseIfMatchVersion('"-1"')).toBeUndefined()
  })

  test('accepts version 0, which means "must not exist yet"', () => {
    expect(parseIfMatchVersion('"0"')).toBe(0)
  })
})
