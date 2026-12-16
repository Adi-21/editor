import type { DimensionNode, ParametricDescriptor } from '@pascal-app/core'
import { DimensionTextEditor } from './inspector-editors'

/**
 * Inspector for a dimension. The variant and the offset are the two
 * things a user re-reaches for; the text override sits with the live
 * reading so it's obvious what it replaces.
 */
export const dimensionParametrics: ParametricDescriptor<DimensionNode> = {
  groups: [
    {
      label: 'Dimension',
      fields: [
        {
          key: 'variant',
          kind: 'enum',
          options: ['aligned', 'linear', 'angular'],
          display: 'segmented',
        },
        {
          key: 'axis',
          kind: 'enum',
          options: ['x', 'y'],
          display: 'segmented',
          visibleIf: (node) => node.variant === 'linear',
        },
        { key: 'text', kind: 'custom', component: DimensionTextEditor },
      ],
    },
    {
      label: 'Placement',
      fields: [
        {
          key: 'offset',
          kind: 'number',
          unit: 'm',
          min: -5,
          max: 5,
          step: 0.05,
          visibleIf: (node) => node.variant !== 'angular',
        },
        {
          key: 'offset',
          kind: 'number',
          unit: 'm',
          min: 0.05,
          max: 5,
          step: 0.05,
          visibleIf: (node) => node.variant === 'angular',
        },
      ],
    },
  ],
}
