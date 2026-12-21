import {
  type AreaUnit,
  type InchFraction,
  type LengthUnit,
  type ProjectUnits,
  resolveProjectUnits,
  type SiteNode,
  useScene,
} from '@pascal-app/core'
import { SegmentedControl } from './../../../../../components/ui/controls/segmented-control'

const LENGTHS: { label: string; value: LengthUnit }[] = [
  { label: 'ft-in', value: 'ft-in' },
  { label: 'ft', value: 'ft' },
  { label: 'mm', value: 'mm' },
  { label: 'cm', value: 'cm' },
  { label: 'm', value: 'm' },
]
const FRACTIONS: { label: string; value: `${InchFraction}` }[] = [
  { label: '1"', value: '1' },
  { label: '½"', value: '2' },
  { label: '¼"', value: '4' },
  { label: '⅛"', value: '8' },
]
const AREAS: { label: string; value: AreaUnit }[] = [
  { label: 'sq ft', value: 'sqft' },
  { label: 'sq m', value: 'sqm' },
  { label: 'sq yd', value: 'sqyd' },
]

/** P1-F01: the project's display units, saved on the site. Starts from the region's units. */
export function ProjectUnitsSection({ site }: { site: SiteNode }) {
  const updateNode = useScene((state) => state.updateNode)
  const units = resolveProjectUnits(site)
  const set = (patch: Partial<ProjectUnits>) => updateNode(site.id, { units: { ...units, ...patch } })

  return (
    <div className="relative flex flex-col gap-1.5 pr-3 pb-2 pl-10" data-testid="project-units">
      <span className="font-medium text-sm">Units</span>
      <SegmentedControl onChange={(length) => set({ length })} options={LENGTHS} value={units.length} />
      {units.length === 'ft-in' && (
        <SegmentedControl
          onChange={(f) => set({ inchFraction: Number(f) as InchFraction })}
          options={FRACTIONS}
          value={`${units.inchFraction}`}
        />
      )}
      <SegmentedControl onChange={(area) => set({ area })} options={AREAS} value={units.area} />
    </div>
  )
}
