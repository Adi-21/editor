import { z } from 'zod'
import { BaseNode, nodeType, objectId } from '../base'

/**
 * Which side of the plan the chain sits outside of. Plan coordinates, so
 * `north` is the +y edge and `east` the +x edge; the chain runs along
 * that edge and reads outwards from the building.
 */
export const DimensionChainSide = z.enum(['north', 'south', 'east', 'west'])

/**
 * A run of dimensions along one side of the plan, derived from the model
 * rather than stored. Each band is a string of measurements at its own
 * distance out from the building, which is how a plan is dimensioned on
 * paper: openings nearest the building, then room to room, then the
 * overall span furthest out.
 *
 * The node stores only where the chain sits and what it shows — every
 * measurement is recomputed from the walls and openings on each render,
 * so adding a door grows the chain a segment (P1-E02).
 */
export const DimensionChainNode = BaseNode.extend({
  id: objectId('dimchain'),
  type: nodeType('dimension-chain'),
  side: DimensionChainSide.default('south'),
  /** Wall end to jamb to jamb to wall end, along the walls facing this side. */
  showOpenings: z.boolean().default(true),
  /** Between the walls that divide the plan across this side. */
  showRooms: z.boolean().default(true),
  /** The whole extent of the plan on this side. */
  showOverall: z.boolean().default(true),
  /** Metres from the plan's edge to the first band. */
  offset: z.number().default(1),
  /** Metres between one band and the next. */
  bandGap: z.number().default(0.7),
}).describe('Dimension chain — a derived run of dimensions along one side of the plan')

export type DimensionChainSide = z.infer<typeof DimensionChainSide>
export type DimensionChainNode = z.infer<typeof DimensionChainNode>
export type DimensionChainNodeId = DimensionChainNode['id']
