import { describe, expect, test } from 'bun:test'
import { toCsv } from './csv'

describe('toCsv', () => {
  test('quotes commas, quotes and newlines', () => {
    expect(toCsv(['a', 'b'], [['x,y', 'say "hi"\nok']])).toBe('a,b\r\n"x,y","say ""hi""\nok"')
  })
  test('defuses spreadsheet formulas', () => {
    expect(toCsv(['n'], [['=HYPERLINK("x")'], ['+91 98765'], ['@SUM(1)'], ['-1']])).toBe(
      `n\r\n"'=HYPERLINK(""x"")"\r\n'+91 98765\r\n'@SUM(1)\r\n'-1`,
    )
  })
  test('empty values', () => {
    expect(toCsv(['a', 'b'], [[null, undefined]])).toBe('a,b\r\n,')
  })
})
