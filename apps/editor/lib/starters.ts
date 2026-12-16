'use client'

import type { StarterSpec } from '@pascal-app/core'
import { buildStarterScene } from '@pascal-app/editor'

export interface CreateSceneFromStarterResult {
  id: string
}

export async function createSceneFromStarter(
  starter: StarterSpec,
): Promise<CreateSceneFromStarterResult> {
  const graph = buildStarterScene(starter)
  const response = await fetch('/api/scenes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: starter.name, graph }),
  })
  if (!response.ok) {
    const text = await response.text().catch(() => '')
    throw new Error(`Failed to create scene from starter (${response.status}): ${text}`)
  }
  const meta = (await response.json()) as { id: string }
  return { id: meta.id }
}
