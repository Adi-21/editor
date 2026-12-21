import {
  DimensionChainNode as DimensionChainNodeSchema,
  type NodeDefinition,
} from '@pascal-app/core'
import { buildDimensionChainFloorplan } from './floorplan'
import { chainMoveOffsetAffordance } from './floorplan-affordances'
import { dimensionChainParametrics } from './parametrics'

/**
 * Dimension chain — an annotation like the dimension it is made of, so
 * it ships `floorplan` and no `geometry` and the 3D view ignores it (G1).
 */
export const dimensionChainDefinition: NodeDefinition<typeof DimensionChainNodeSchema> = {
  kind: 'dimension-chain',
  schemaVersion: 1,
  schema: DimensionChainNodeSchema,
  category: 'analysis',

  defaults: () => {
    const stub = DimensionChainNodeSchema.parse({
      id: 'dimchain_default' as never,
      type: 'dimension-chain',
    })
    const { id: _id, type: _type, ...rest } = stub
    return rest
  },

  capabilities: {
    selectable: { hitVolume: 'bbox' },
    duplicable: false,
    deletable: true,
  },

  parametrics: dimensionChainParametrics,

  floorplan: buildDimensionChainFloorplan,
  floorplanAffordances: {
    'move-chain-offset': chainMoveOffsetAffordance,
  },

  tool: () => import('./tool'),
  toolHints: [
    { key: 'Click', label: 'Dimension the side of the plan nearest the pointer' },
    { key: 'Esc', label: 'Leave the tool' },
  ],

  presentation: {
    label: 'Dimension chain',
    description: 'A run of dimensions along one side of the plan, kept in step with the model.',
    icon: { kind: 'url', src: '/icons/dimension-chain.svg' },
    paletteSection: 'structure',
    paletteOrder: 61,
  },

  mcp: {
    description:
      'A derived run of dimensions outside one side of the plan: openings (wall end to jamb to jamb), room to room, and the overall span. It stores no measurements — every segment is recomputed from the walls and openings, so the chain follows the model.',
  },
}
