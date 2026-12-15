---
id: 0007
title: The hosted scene store talks to Supabase over PostgREST, with one SQL function for saves
status: accepted
date: 2026-12-16
deciders: @adityacubicles45
---

## Context
F-01. `createSceneStore()` only ever returned `SqliteSceneStore`, which writes
`~/.pascal/data/pascal.db`. Vercel functions have a per-instance `/tmp` and no
shared disk, so on the deployment scenes either never landed or died with the
instance ([issue](../issues/scenes-not-persisted-on-vercel.md)).

The groundwork was already pointing one way: `SceneStore.backend` is typed
`'sqlite' | 'supabase'`, `.env.example` describes `SUPABASE_*` as "used by the
scene-storage adapter", `turbo.json` passes the Supabase vars through, and
DEPLOY.md tells the operator to set them. Only the adapter was missing.

The `/api/scenes` routes (GET/POST/PUT/PATCH/DELETE, `If-Match` optimistic
locking) already existed and needed no change — guardrail G7 earned its keep.

## Decision
- `SupabaseSceneStore` in `packages/mcp/src/storage/supabase-scene-store.ts`
  implements `SceneStore` against Postgres **through PostgREST**, not a TCP
  Postgres driver.
- Transport is `postgrest.ts`: ~160 lines of `fetch`, no new dependency.
- `save()` calls one SQL function, `save_scene`. The version check, the scene
  write and the history row commit together there; a `select ... for update`
  serialises concurrent saves of the same scene.
- `rename()` and `delete()` use version-filtered writes as their atomic gate
  (`?id=eq.x&version=eq.n`) and treat "zero rows affected" as a conflict.
- Backend choice: `PASCAL_SCENE_STORE` if set, else Supabase when
  `SUPABASE_URL` + a key are present, else SQLite.
- Schema in `supabase/migrations/`, idempotent, RLS on with **no policies** so
  only the service-role key reaches the tables.
- `saveMode: 'draft'` is now honoured by both backends: a draft rewrites the
  working model in place (same version, no `scene_revisions` row). The MCP
  `save_scene` tool has defaulted to `draft` and advertised
  "without polluting version history" since before the fork; until now every
  draft still burnt a version.

## Why (and the alternatives we rejected)
- **`@supabase/supabase-js`** → rejected: the store needs five table calls and
  one RPC. The client's auth, realtime and storage modules would be dead weight
  in a serverless function, and `packages/mcp` has stayed free of runtime
  dependencies beyond the MCP SDK and zod.
- **`postgres` / `pg` over the Supabase pooler** → rejected for now: real
  transactions would port the SQLite semantics exactly, but it needs TCP (no
  edge runtime), connection-pool care per invocation, and a dependency. The one
  place that genuinely needs a transaction got a SQL function instead. Revisit
  if we start needing multi-table transactions.
- **`graph jsonb` instead of `text`** → rejected: `graphHash` must match the
  exact bytes the client sent, and jsonb normalises key order and whitespace.
  Queryable graphs are a Phase 6 problem; a generated column can be added then.
- **Keeping project placeholders in memory** (as SQLite does) → rejected: a
  `createProject` on one instance would vanish before the first save reached
  another. They get the `scene_projects` table.
- **Doing nothing until auth exists** → rejected: the deploy is live and
  losing work now.

## Consequences
- The hosted app keeps scenes. The regression guard asked for in the issue is
  `supabase-scene-store.integration.test.ts`, which skips without credentials
  and runs against a scratch project with them.
- A deploy now has a setup step: apply the migration before setting the keys.
  DEPLOY.md carries it.
- Two storage paths to keep in step. They share validation, hashing and limits
  via `scene-store-shared.ts`, and the contract lives in `types.ts`; anything
  new belongs in the shared file, not in one store.
- No per-user isolation yet. RLS is on with no policies, so the service-role
  key and the route handlers' `BEEAVER_SCENE_API_TOKEN` are the whole security
  model. Real policies need the tenancy fields in G6 (`workspaceId`,
  `createdBy`), which `SceneStore` does not have yet — that is Phase 4's auth
  work, and it will want this file re-read.
- `P1-K01` (autosave + version history) now has what it needs: drafts that do
  not pollute history, and `scene_revisions` rows it can list and restore.
