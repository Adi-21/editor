import { hasSupabaseConfig } from './supabase-scene-store'
import { SceneInvalidError, type SceneStore } from './types'

export * from './postgrest'
export * from './scene-store-shared'
export * from './slug'
export * from './sqlite-scene-store'
export * from './supabase-scene-store'
export * from './types'

export type SceneStoreBackend = 'sqlite' | 'supabase'

/**
 * Picks the scene store backend for this process.
 *
 * `PASCAL_SCENE_STORE` wins when set. Otherwise Supabase credentials mean a
 * hosted deployment, and their absence means local development. Serverless
 * functions have no durable disk, so a hosted deploy that silently fell back
 * to SQLite would lose every scene on cold start
 * (brain/issues/scenes-not-persisted-on-vercel.md).
 */
export function resolveSceneStoreBackend(env: NodeJS.ProcessEnv = process.env): SceneStoreBackend {
  const explicit = env.PASCAL_SCENE_STORE?.trim().toLowerCase()
  if (explicit === 'sqlite' || explicit === 'supabase') return explicit
  if (explicit !== undefined && explicit !== '') {
    throw new SceneInvalidError(
      `PASCAL_SCENE_STORE must be "sqlite" or "supabase" (got "${explicit}")`,
    )
  }

  return hasSupabaseConfig(env) ? 'supabase' : 'sqlite'
}

/**
 * Factory for Beeaver's scene store.
 *
 * Local dev gets the SQLite store, which writes to `~/.pascal/data/pascal.db`
 * by default (`PASCAL_DB_PATH` for an exact file, `PASCAL_DATA_DIR` for a
 * directory). A deploy with `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` set
 * gets the Postgres-backed store instead.
 */
export async function createSceneStore(env?: NodeJS.ProcessEnv): Promise<SceneStore> {
  const resolvedEnv = env ?? process.env
  if (resolveSceneStoreBackend(resolvedEnv) === 'supabase') {
    const mod = await import('./supabase-scene-store')
    return new mod.SupabaseSceneStore({ env: resolvedEnv })
  }
  const mod = await import('./sqlite-scene-store')
  return new mod.SqliteSceneStore({ env: resolvedEnv })
}
