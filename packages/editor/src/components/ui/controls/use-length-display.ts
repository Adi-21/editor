import { formatLength, lengthFormatFor, lengthUnitFor } from '@pascal-app/core'
import { useViewer } from '@pascal-app/viewer'
import { useCallback } from 'react'

/**
 * Fields with `unit="m"` hold metres but show and take the project's units (P1-F01):
 * `10'6 1/2"`, `3200mm`. Other fields show their number to `precision`.
 */
export function useLengthDisplay(unit: string, precision: number) {
  const system = useViewer((state) => state.unit)
  const isLength = unit === 'm'
  const lengthUnit = lengthUnitFor(system)
  const show = useCallback(
    (value: number) =>
      isLength
        ? formatLength(value, lengthUnit, {
            ...lengthFormatFor(system),
            // In metres keep the field's own precision (wall thickness is 0.115m, not 0.12m)
            ...(lengthUnit === 'm' && { decimals: Math.max(precision, 2) }),
          })
        : value.toFixed(precision),
    [isLength, lengthUnit, system, precision],
  )
  return { isLength, lengthUnit, system, show }
}
