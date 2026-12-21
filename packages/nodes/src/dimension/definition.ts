import { DimensionNode as DimensionNodeSchema, type NodeDefinition } from '@pascal-app/core'
import { buildDimensionFloorplan } from './floorplan'
import {
  dimensionMoveEndpointAffordance,
  dimensionMoveOffsetAffordance,
} from './floorplan-affordances'
import { dimensionParametrics } from './parametrics'

/**
 * Dimension — an annotation, so it has `floorplan` and no `geometry`:
 * it is drawn in the plan and the 3D view ignores it entirely (G1).
 */
export const dimensionDefinition: NodeDefinition<typeof DimensionNodeSchema> = {
  kind: 'dimension',
  schemaVersion: 1,
  schema: DimensionNodeSchema,
  category: 'analysis',

  defaults: () => {
    const stub = DimensionNodeSchema.parse({ id: 'dimension_default' as never, type: 'dimension' })
    const { id: _id, type: _type, ...rest } = stub
    return rest
  },

  capabilities: {
    selectable: { hitVolume: 'bbox' },
    duplicable: true,
    deletable: true,
  },

  parametrics: dimensionParametrics,

  floorplan: buildDimensionFloorplan,
  floorplanAffordances: {
    'move-dimension-endpoint': dimensionMoveEndpointAffordance,
    'move-dimension-offset': dimensionMoveOffsetAffordance,
  },

  tool: () => import('./tool'),
  toolHints: [
    { key: 'Click', label: 'Place the two ends of the dimension' },
    { key: 'Alt', label: 'Ignore snapping and place a free point' },
    { key: 'Esc', label: 'Cancel the dimension being drawn' },
  ],

  presentation: {
    label: 'Dimension',
    description: 'A measured span or angle annotating the plan.',
    icon: { kind: 'url', src: '/icons/dimension.svg' },
    paletteSection: 'structure',
    paletteOrder: 60,
  },

  mcp: {
    description:
      'A plan annotation measuring a distance (aligned or axis-projected) or the angle between two legs. Endpoints can anchor to wall ends, wall midpoints and opening jambs so the measurement follows the model.',
  },
}
