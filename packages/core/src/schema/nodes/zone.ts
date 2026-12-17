import dedent from 'dedent'
import { z } from 'zod'
import { BaseNode, nodeType, objectId } from '../base'

export const ZoneNode = BaseNode.extend({
  id: objectId('zone'),
  type: nodeType('zone'),
  name: z.string(),
  // Polygon boundary - array of [x, z] coordinates defining the zone
  polygon: z.array(z.tuple([z.number(), z.number()])),
  // Room type id from the project's region pack (P1-D02). Optional, so old scenes still load.
  roomType: z.string().optional(),
  // 'flat' = an outline around the rooms of one flat, for the per-flat area statement (P1-D04)
  zoneKind: z.enum(['room', 'flat']).default('room'),
  // Made and kept in step by space detection from closed walls (P1-D01); hand-drawn zones are false.
  autoFromWalls: z.boolean().default(false),
  // Visual styling
  color: z.string().default('#3b82f6'), // Default blue
  metadata: z.json().optional().default({}),
}).describe(
  dedent`
  Zone schema - a polygon zone attached to a level
  - object: "zone"
  - id: zone id
  - levelId: level this zone is attached to
  - name: zone name
  - roomType: room type id from the region pack (optional)
  - zoneKind: 'room' (default) or 'flat' (an outline grouping the rooms of one flat)
  - autoFromWalls: true when the zone was made from closed walls and follows them
  - polygon: array of [x, z] points defining the zone boundary
  - color: hex color for visual styling
  - metadata: zone metadata (optional)
  `,
)

export type ZoneNode = z.infer<typeof ZoneNode>
