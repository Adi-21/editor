import type { SceneGraph } from '../utils/clone-scene-graph'

/**
 * Version of the saved scene format. Bump it only together with a new entry
 * in `sceneMigrations` and a fixture saved in the old format
 * (`wiki/architecture/scene-versioning.md`).
 */
export const SCENE_SCHEMA_VERSION = 1

export type SceneMigration = {
  /** The version this step produces; steps run in order from the scene's version. */
  to: number
  description: string
  up: (graph: SceneGraph) => SceneGraph
}

export const sceneMigrations: readonly SceneMigration[] = [
  {
    to: 1,
    description:
      'Scenes gain a schemaVersion stamp. Version 0 means "saved before F-04"; its nodes are already in the version-1 shape.',
    up: (graph) => graph,
  },
]

export class SceneSchemaVersionError extends Error {
  readonly found: unknown
  readonly supported: number

  constructor(found: unknown, supported: number) {
    super(
      typeof found === 'number' && found > supported
        ? `Scene was saved in format version ${found}, but this app reads up to version ${supported}. Update the app to open it.`
        : `Scene has an invalid format version (${JSON.stringify(found)}).`,
    )
    this.name = 'SceneSchemaVersionError'
    this.found = found
    this.supported = supported
  }

  /** True when the scene comes from a newer app, as opposed to a corrupt stamp. */
  get isNewer(): boolean {
    return typeof this.found === 'number' && this.found > this.supported
  }
}

export function isSceneSchemaVersionError(error: unknown): error is SceneSchemaVersionError {
  return error instanceof Error && error.name === 'SceneSchemaVersionError'
}

/** The stamped format version; an unstamped scene is version 0. Throws on a stamp it can't read. */
export function readSceneSchemaVersion(graph: { schemaVersion?: unknown }): number {
  const version = graph.schemaVersion
  if (version === undefined) return 0
  if (
    typeof version !== 'number' ||
    !Number.isInteger(version) ||
    version < 0 ||
    version > SCENE_SCHEMA_VERSION
  ) {
    throw new SceneSchemaVersionError(version, SCENE_SCHEMA_VERSION)
  }
  return version
}

/** Any `{ nodes, rootNodeIds }` shape: stamping doesn't depend on node types. */
type StampableGraph = { nodes: Record<string, unknown>; rootNodeIds: readonly string[] }

export type SceneMigrationResult<G extends SceneGraph> = {
  graph: G & { schemaVersion: number }
  fromVersion: number
  applied: string[]
}

/**
 * Brings a saved scene up to `SCENE_SCHEMA_VERSION`. Pure: returns a new graph
 * and never mutates the input. Refuses scenes written by a newer app rather
 * than loading data whose meaning it can't know.
 */
export function migrateSceneGraph<G extends SceneGraph>(graph: G): SceneMigrationResult<G> {
  const fromVersion = readSceneSchemaVersion(graph)
  let current: SceneGraph = graph
  const applied: string[] = []
  for (const step of sceneMigrations) {
    if (step.to <= fromVersion) continue
    current = step.up(current)
    applied.push(`v${step.to}: ${step.description}`)
  }
  return {
    graph: { ...(current as G), schemaVersion: SCENE_SCHEMA_VERSION },
    fromVersion,
    applied,
  }
}

/** Stamps a graph that is already in the current format, for every code path that writes scenes. */
export function stampSceneGraph<G extends StampableGraph>(graph: G): G & { schemaVersion: number } {
  return { ...graph, schemaVersion: SCENE_SCHEMA_VERSION }
}
