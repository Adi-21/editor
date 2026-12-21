import {
  type AnyNode,
  type AreaStatementFloor,
  computeAreaStatement,
  formatArea,
  type LevelNode,
  polygonArea,
  resolveProjectUnits,
  resolveRegionPack,
  type SiteNode,
  useScene,
  type WallNode,
  type ZoneNode,
} from '@pascal-app/core'
import { useMemo, useState } from 'react'

function floorsOf(site: SiteNode, nodes: Record<string, AnyNode>): AreaStatementFloor[] {
  const levels: LevelNode[] = []
  for (const buildingId of site.children) {
    const building = nodes[buildingId]
    if (building?.type !== 'building') continue
    for (const id of building.children) {
      const level = nodes[id]
      if (level?.type === 'level') levels.push(level)
    }
  }
  return levels
    .sort((a, b) => a.level - b.level)
    .map((level) => {
      const children = level.children.map((id) => nodes[id]).filter(Boolean) as AnyNode[]
      return {
        levelId: level.id,
        name: level.name || `Level ${level.level}`,
        zones: children.filter((n): n is ZoneNode => n.type === 'zone'),
        walls: children.filter((n): n is WallNode => n.type === 'wall'),
      }
    })
}

/** P1-D04: the region's area statement, per floor and for the whole building. */
export function AreaStatementSection({ site }: { site: SiteNode }) {
  const nodes = useScene((state) => state.nodes)
  const updateNode = useScene((state) => state.updateNode)
  const pack = resolveRegionPack(site.region)
  // The project's area unit (Site → Units, P1-F01)
  const unit = resolveProjectUnits(site).area
  const [loadingDraft, setLoadingDraft] = useState<string | null>(null)

  const statement = useMemo(
    () =>
      computeAreaStatement(pack, floorsOf(site, nodes), {
        loadingPercent: site.areaLoading,
        plotArea: site.polygon?.points ? polygonArea(site.polygon.points) : undefined,
      }),
    [pack, site, nodes],
  )
  const usesLoading = pack.areaStatements.some((s) => s.loading)
  const show = (v: number | null | undefined) =>
    v === null || v === undefined ? '—' : formatArea(v, unit, v === 0 ? 0 : undefined)

  const commitLoading = () => {
    if (loadingDraft === null) return
    const value = Number.parseFloat(loadingDraft)
    updateNode(site.id, { areaLoading: Number.isFinite(value) && value >= 0 ? value : undefined })
    setLoadingDraft(null)
  }

  return (
    <div className="relative flex flex-col gap-2 pr-3 pb-3 pl-10" data-testid="area-statement">
      <div className="flex items-baseline justify-between">
        <span className="font-medium text-sm">Area statement</span>
        <span className="text-[10px] text-muted-foreground">typical rules, unconfirmed</span>
      </div>
      {usesLoading && (
        <label className="flex items-center justify-between text-muted-foreground text-xs">
          Loading %
          <input
            aria-label="Loading %"
            className="w-16 rounded border border-border/50 bg-accent/50 px-1.5 py-0.5 text-right text-foreground text-xs focus:border-primary focus:outline-none"
            min={0}
            onBlur={commitLoading}
            onChange={(e) => setLoadingDraft(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && commitLoading()}
            placeholder="—"
            type="number"
            value={loadingDraft ?? site.areaLoading ?? ''}
          />
        </label>
      )}
      <div className="flex flex-col gap-1.5">
        {pack.areaStatements.map((s) => (
          <div className="text-xs" key={s.id}>
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">{s.label}</span>
              <span className="text-foreground" data-testid={`area-${s.id}`}>
                {show(statement.total[s.id])}
              </span>
            </div>
            {/* With several floors, each flat's whole total first (a duplex adds its floors) */}
            {statement.floors.length > 1 &&
              statement.flats.map((flat) =>
                flat.values[s.id] === null ? null : (
                  <div
                    className="flex justify-between gap-2 pl-2 font-medium text-[11px] text-foreground/80"
                    key={flat.name}
                  >
                    <span>
                      {flat.name}
                      {flat.floors.length > 1 && (
                        <span className="font-normal text-muted-foreground/70">
                          {' '}
                          · {flat.floors.length} floors
                        </span>
                      )}
                    </span>
                    <span data-testid={`area-${s.id}-flat-total-${flat.name}`}>
                      {show(flat.values[s.id])}
                    </span>
                  </div>
                ),
              )}
            {statement.floors.map((floor) => (
              <div key={floor.levelId}>
                {statement.floors.length > 1 && floor.values[s.id] !== null && (
                  <div className="flex justify-between gap-2 pl-2 text-[11px] text-muted-foreground/70">
                    <span>{floor.name}</span>
                    <span>{show(floor.values[s.id])}</span>
                  </div>
                )}
                {floor.flats.map((flat) =>
                  flat.values[s.id] === null ? null : (
                    <div
                      className="flex justify-between gap-2 pl-4 text-[11px] text-muted-foreground/70"
                      key={flat.zoneId}
                    >
                      <span>{flat.name}</span>
                      <span data-testid={`area-${s.id}-flat-${flat.name}`}>
                        {show(flat.values[s.id])}
                      </span>
                    </div>
                  ),
                )}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
