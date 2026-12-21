import type { DimensionChainNode, ParametricDescriptor } from '@pascal-app/core'

/**
 * Inspector for a chain. The bands are the interesting part — a working
 * drawing usually wants all three, a presentation plan often wants only
 * the overall span.
 */
export const dimensionChainParametrics: ParametricDescriptor<DimensionChainNode> = {
  groups: [
    {
      label: 'Chain',
      fields: [
        {
          key: 'side',
          kind: 'enum',
          options: ['north', 'south', 'east', 'west'],
          display: 'segmented',
        },
      ],
    },
    {
      label: 'Bands',
      fields: [
        { key: 'showOpenings', kind: 'boolean' },
        { key: 'showRooms', kind: 'boolean' },
        { key: 'showOverall', kind: 'boolean' },
      ],
    },
    {
      label: 'Placement',
      fields: [
        { key: 'offset', kind: 'number', unit: 'm', min: 0.2, max: 8, step: 0.05 },
        { key: 'bandGap', kind: 'number', unit: 'm', min: 0.2, max: 3, step: 0.05 },
      ],
    },
  ],
}
