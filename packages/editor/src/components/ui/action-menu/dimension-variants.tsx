'use client'

import useEditor, { type DimensionVariantChoice } from '../../../store/use-editor'
import { SegmentedControl } from '../controls/segmented-control'

const DIMENSION_VARIANTS: { label: string; value: DimensionVariantChoice }[] = [
  { label: 'Aligned', value: 'aligned' },
  { label: 'Linear', value: 'linear' },
  { label: 'Angle', value: 'angular' },
]

/**
 * Picks what the dimension tool places next. Aligned measures the span
 * itself, linear projects it onto an axis, angle measures between two
 * legs from a corner.
 */
export function DimensionVariants() {
  const dimensionVariant = useEditor((state) => state.dimensionVariant)
  const setDimensionVariant = useEditor((state) => state.setDimensionVariant)

  return (
    <div className="flex items-center justify-center gap-2 px-1">
      <span className="font-medium text-[11px] text-muted-foreground uppercase tracking-wide">
        Measure
      </span>
      <SegmentedControl
        className="w-[220px]"
        onChange={setDimensionVariant}
        options={DIMENSION_VARIANTS}
        value={dimensionVariant}
      />
    </div>
  )
}
