// lib/scenegraph/schema/nodes/site.ts

import dedent from 'dedent'
import { z } from 'zod'
import { BaseNode, nodeType, objectId } from '../base'

// Region pack ids (F-03). Shared by the site and the asset metadata, so there's one list in schemas.
export const RegionIdSchema = z.enum(['IN', 'AE'])

// 2D Polygon
const PropertyLineData = z.object({
  type: z.literal('polygon'),
  points: z.array(z.tuple([z.number(), z.number()])),
})

// 3D Polygon/Mesh
// const TerrainData = z.object({
//   type: z.literal('terrain'),
//   points: z.array(z.tuple([z.number(), z.number(), z.number()])),
// })

export const SiteNode = BaseNode.extend({
  id: objectId('site'),
  type: nodeType('site'),
  // Specific props
  polygon: PropertyLineData.optional().default({
    type: 'polygon',
    // Default 30x30 square centered at origin
    points: [
      [-15, -15],
      [15, -15],
      [15, 15],
      [-15, 15],
    ],
  }),
  // Project-level region (F-03). Optional with a default, so old scenes keep loading (G3).
  region: RegionIdSchema.optional().default('IN'),
  // Display units for this project (P1-F01). Unset = the region pack's plan units.
  units: z
    .object({
      length: z.enum(['ft-in', 'ft', 'in', 'm', 'cm', 'mm']),
      area: z.enum(['sqm', 'sqft', 'sqyd']),
      inchFraction: z.union([
        z.literal(1),
        z.literal(2),
        z.literal(4),
        z.literal(8),
        z.literal(16),
      ]),
    })
    .optional(),
  // Common-area loading in % for super built-up area (P1-D04). Unset until someone enters it.
  areaLoading: z.number().min(0).optional(),
  // terrain: TerrainData,
  children: z.array(z.string()).default([]),
}).describe(
  dedent`
  Site node - used to represent a site
  - polygon: polygon data
  - region: region pack id ('IN' or 'AE') that sets units, openings and room names
  - areaLoading: common-area loading in % for super built-up area (optional)
  - units: display units for the project (optional; defaults from the region)
  - children: array of child node ids (buildings, items)
  `,
)

export type SiteNode = z.infer<typeof SiteNode>
