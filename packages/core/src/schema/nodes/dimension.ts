import { z } from 'zod'
import { BaseNode, nodeType, objectId } from '../base'

/**
 * What a dimension endpoint is attached to. When set, the plan reads the
 * live position off that node instead of the stored point, so moving a
 * wall carries its dimensions with it. The stored point stays as the
 * fallback for when the anchored node is deleted.
 */
export const DimensionAnchor = z.object({
  nodeId: z.string(),
  /**
   * Which feature of the node the endpoint follows.
   * `start` / `end` — a wall's or fence's endpoints.
   * `center` — an opening's centre on its host wall.
   * `jamb-start` / `jamb-end` — an opening's two edges, which is what a
   * builder actually dimensions to.
   */
  feature: z.enum(['start', 'end', 'center', 'jamb-start', 'jamb-end']),
})

export const DimensionVariant = z.enum(['aligned', 'linear', 'angular'])

export const DimensionNode = BaseNode.extend({
  id: objectId('dimension'),
  type: nodeType('dimension'),
  /**
   * `aligned` — the dimension line runs parallel to the measured span.
   * `linear` — the span is projected onto one axis first (`axis`).
   * `angular` — the angle at `vertex` between the two points.
   */
  variant: DimensionVariant.default('aligned'),
  /** Level-local plan metres (G2: SI in, regional units at the edges). */
  start: z.tuple([z.number(), z.number()]).default([0, 0]),
  end: z.tuple([z.number(), z.number()]).default([1, 0]),
  /** Angular only: the corner the angle opens from. */
  vertex: z.tuple([z.number(), z.number()]).nullable().default(null),
  /**
   * How far the dimension line sits off the measured span, in metres.
   * Signed: the sign picks the side. Angular reads it as the arc radius.
   */
  offset: z.number().default(0.6),
  /** Linear only. Null falls back to whichever axis the span is longer on. */
  axis: z.enum(['x', 'y']).nullable().default(null),
  startAnchor: DimensionAnchor.nullable().default(null),
  endAnchor: DimensionAnchor.nullable().default(null),
  vertexAnchor: DimensionAnchor.nullable().default(null),
  /** Replaces the measured text when set — "VARIES", "2400 CLEAR". */
  textOverride: z.string().nullable().default(null),
}).describe('Dimension — an annotation measuring a span or an angle in the plan')

export type DimensionAnchor = z.infer<typeof DimensionAnchor>
export type DimensionVariant = z.infer<typeof DimensionVariant>
export type DimensionNode = z.infer<typeof DimensionNode>
export type DimensionNodeId = DimensionNode['id']
