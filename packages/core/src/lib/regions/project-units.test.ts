import { describe, expect, test } from 'bun:test'
import { SiteNode } from '../../schema/nodes/site'
import {
  areaUnitFor,
  formatLength,
  isImperialSystem,
  lengthFormatFor,
  lengthUnitFor,
} from '../units'
import { resolveProjectUnits, toggleUnitSystem } from './project-units'

const site = (extra: object = {}) => SiteNode.parse({ id: 'site_u', type: 'site', ...extra })

describe('project units (P1-F01)', () => {
  test('without a setting, a project shows its region units: ft-in and sq ft in India, mm and m² in the UAE', () => {
    expect(resolveProjectUnits(site())).toEqual({ length: 'ft-in', area: 'sqft', inchFraction: 1 })
    expect(resolveProjectUnits(site({ region: 'AE' }))).toEqual({
      length: 'mm',
      area: 'sqm',
      inchFraction: 1,
    })
  })

  test('a project setting is saved on the site and wins over the region', () => {
    const units = { length: 'cm', area: 'sqyd', inchFraction: 1 } as const
    expect(resolveProjectUnits(site({ units }))).toEqual(units)
    expect(site().units).toBeUndefined()
    expect(
      SiteNode.safeParse({ id: 'site_u', type: 'site', units: { length: 'yd' } }).success,
    ).toBe(false)
  })

  test('the m / ft toggle flips between metric and imperial and keeps the inch fraction', () => {
    expect(toggleUnitSystem({ length: 'ft-in', area: 'sqft', inchFraction: 2 })).toEqual({
      length: 'm',
      area: 'sqm',
      inchFraction: 2,
    })
    expect(toggleUnitSystem({ length: 'mm', area: 'sqm', inchFraction: 4 })).toEqual({
      length: 'ft-in',
      area: 'sqft',
      inchFraction: 4,
    })
  })

  test('everything that formats from the display setting follows project units, fraction included', () => {
    const units = { length: 'ft-in', area: 'sqft', inchFraction: 2 } as const
    expect(lengthUnitFor(units)).toBe('ft-in')
    expect(areaUnitFor(units)).toBe('sqft')
    expect(formatLength(3.2131, lengthUnitFor(units), lengthFormatFor(units))).toBe(`10'6 1/2"`)
    expect(formatLength(2.3, lengthUnitFor({ length: 'mm', area: 'sqm', inchFraction: 1 }))).toBe(
      '2300mm',
    )
    expect(lengthUnitFor('imperial')).toBe('ft-in')
    expect(lengthFormatFor('metric')).toEqual({})
    expect(isImperialSystem(units)).toBe(true)
    expect(isImperialSystem({ length: 'mm', area: 'sqm', inchFraction: 1 })).toBe(false)
  })
})
