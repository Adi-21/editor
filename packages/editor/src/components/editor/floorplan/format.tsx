import type { ReferenceScaleUnit } from './types'

export function formatMeasurement(
  value: number,
  unit: 'metric' | 'imperial',
  metersPerUnit: number | null = null,
) {
  const measuredValue = metersPerUnit && metersPerUnit > 0 ? value * metersPerUnit : value
  if (unit === 'imperial') {
    const feet = measuredValue * 3.280_84
    const wholeFeet = Math.floor(feet)
    const inches = Math.round((feet - wholeFeet) * 12)
    if (inches === 12) return `${wholeFeet + 1}'0"`
    return `${wholeFeet}'${inches}"`
  }
  return `${Number.parseFloat(measuredValue.toFixed(2))}m`
}

export function formatNumber(value: number, fractionDigits = 2) {
  return Number.parseFloat(value.toFixed(fractionDigits)).toString()
}

export function convertReferenceLengthToMeters(value: number, unit: ReferenceScaleUnit) {
  switch (unit) {
    case 'centimeters':
      return value / 100
    case 'feet':
      return value * 0.3048
    case 'inches':
      return value * 0.0254
    default:
      return value
  }
}

export function getReferenceScaleUnitLabel(unit: ReferenceScaleUnit) {
  switch (unit) {
    case 'centimeters':
      return 'cm'
    case 'feet':
      return 'ft'
    case 'inches':
      return 'in'
    default:
      return 'm'
  }
}

export function formatReferenceScaleLabel(value: number, unit: ReferenceScaleUnit) {
  return `${formatNumber(value)} ${getReferenceScaleUnitLabel(unit)}`
}
