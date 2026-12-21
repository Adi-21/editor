'use client'

import {
  REGION_DEFAULTS,
  type RegionId,
  type StarterSpec,
  starterFootprint,
  startersForRegion,
} from '@pascal-app/core'
import { Info } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { StarterCard } from '@/components/starter-card'
import { createSceneFromStarter } from '@/lib/starters'

const REGIONS: { id: RegionId; label: string; blurb: string }[] = [
  {
    id: 'IN',
    label: 'India',
    blurb:
      'Sites are sold by the plot, so these start with the land. The house sits inside the setbacks; the rest is yours to draw.',
  },
  {
    id: 'AE',
    label: 'UAE',
    blurb:
      'Homes are sold by the unit, so these start with the unit. Townhouses and villas come with their plot.',
  },
]

export default function StartersPage() {
  const router = useRouter()
  const [region, setRegion] = useState<RegionId>('IN')
  const [error, setError] = useState<string | null>(null)

  const starters = startersForRegion(region)
  const active = REGIONS.find((entry) => entry.id === region)
  // One scale for the whole tab, so the previews compare.
  const fitExtent = Math.max(
    ...starters.map((starter) => {
      const land = starter.plot ?? starterFootprint(starter)
      return land ? Math.max(land.width, land.depth) : 0
    }),
  )

  const handleUse = async (starter: StarterSpec) => {
    setError(null)
    try {
      const { id } = await createSceneFromStarter(starter)
      router.push(`/scene/${id}`)
    } catch (err) {
      // The detail is for us, not for someone who clicked a plot. ROADMAP F-17.
      console.error(`Starter "${starter.id}" failed to open`, err)
      setError(`We couldn't open ${starter.name}. Try another one, or start a blank plan.`)
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 border-border border-b bg-background/95 backdrop-blur">
        <div className="container mx-auto flex items-center justify-between gap-4 px-6 py-4">
          <nav className="flex items-center gap-4 text-sm">
            <Link
              className="text-muted-foreground transition-colors hover:text-foreground"
              href="/"
            >
              Home
            </Link>
            <span className="text-muted-foreground">/</span>
            <Link
              className="text-muted-foreground transition-colors hover:text-foreground"
              href="/start"
            >
              Start
            </Link>
            <span className="text-muted-foreground">/</span>
            <span className="font-medium text-foreground">Plot starters</span>
          </nav>
          <Link
            className="rounded-md border border-border bg-accent px-3 py-1.5 font-medium text-sm hover:bg-accent/80"
            href="/templates"
          >
            Room templates
          </Link>
        </div>
      </header>

      <main className="container mx-auto max-w-6xl px-6 py-12">
        <div className="mb-8">
          <h1 className="font-bold text-3xl tracking-tight">Start from a plot</h1>
          <p className="mt-2 max-w-2xl text-muted-foreground text-sm">
            The sizes people actually build on. Pick one and you get the land, the setbacks and a
            shell to draw inside.
          </p>
        </div>

        <div
          aria-label="Region"
          className="mb-6 inline-flex rounded-lg border border-border/60 bg-muted/30 p-1"
          role="tablist"
        >
          {REGIONS.map((entry) => (
            <button
              aria-selected={entry.id === region}
              className={`rounded-md px-4 py-1.5 font-medium text-sm transition-colors ${
                entry.id === region
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
              key={entry.id}
              onClick={() => setRegion(entry.id)}
              role="tab"
              type="button"
            >
              {REGION_DEFAULTS[entry.id].label}
            </button>
          ))}
        </div>

        {active && <p className="mb-6 max-w-2xl text-muted-foreground text-sm">{active.blurb}</p>}

        {error && (
          <div className="mb-6 max-w-xl rounded-md border border-destructive/40 bg-destructive/10 p-3 text-destructive text-sm">
            {error}
          </div>
        )}

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {starters.map((starter) => (
            <StarterCard
              fitExtent={fitExtent}
              key={starter.id}
              onUse={handleUse}
              starter={starter}
            />
          ))}
        </div>

        <p className="mt-10 flex max-w-3xl items-start gap-2 rounded-lg border border-border/60 bg-muted/20 p-4 text-muted-foreground text-xs">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            Setbacks, wall thicknesses and floor heights here are typical values for the region, not
            the rule in any one city. Building bye-laws differ by authority, road width and plot
            size — check yours before a drawing goes for approval.
          </span>
        </p>
      </main>
    </div>
  )
}
