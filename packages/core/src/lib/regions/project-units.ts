import type { SiteNode } from '../../schema/nodes/site'
import type { ProjectUnits } from '../units'
import { resolveRegionPack } from './index'

/** The units a project is shown in: its own setting, else its region's plan units (P1-F01). */
export function resolveProjectUnits(
  site: Pick<SiteNode, 'region' | 'units'> | undefined,
): ProjectUnits {
  if (site?.units) return site.units
  const pack = resolveRegionPack(site?.region)
  return { length: pack.units.planLength, area: pack.units.area, inchFraction: 1 }
}

const IMPERIAL_LENGTHS = new Set<ProjectUnits['length']>(['ft-in', 'ft', 'in'])

/** The quick m / ft toggle: metric ↔ imperial, keeping the inch fraction. */
export function toggleUnitSystem(units: ProjectUnits): ProjectUnits {
  return IMPERIAL_LENGTHS.has(units.length)
    ? { length: 'm', area: 'sqm', inchFraction: units.inchFraction }
    : { length: 'ft-in', area: 'sqft', inchFraction: units.inchFraction }
}
