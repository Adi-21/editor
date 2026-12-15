---
title: Saved scenes don't persist on the Vercel deployment
status: solved
area: storage, deploy
roadmap: F-01
reported: 2026-12-10 by @adi-21
solved: 2026-12-16 by @adityacubicles45
---

## Symptom
On the Vercel deployment, saved scenes disappear (seen after cold starts) or
fail to save. The exact error text was never captured.

## Root cause
The app gets its store from `apps/editor/lib/scene-store-server.ts` →
`createSceneStore()` in `packages/mcp/src/storage/index.ts`. That was a
**SQLite file** at `~/.pascal/data/pascal.db`, or at `PASCAL_DB_PATH` /
`PASCAL_DATA_DIR` if set. Vercel functions have no persistent, shared disk:
only a per-instance `/tmp` that gets wiped. So the data either never landed or
didn't outlive the instance.

Older notes said the store was in-memory. That was wrong; it was SQLite on
local disk.

## Tried (and failed)
- Nothing before the fix.

## Solution
F-01. `SupabaseSceneStore` (`packages/mcp/src/storage/supabase-scene-store.ts`)
implements the same `SceneStore` interface against Postgres over PostgREST.
`createSceneStore()` returns it when `SUPABASE_URL` + a key are set, and SQLite
otherwise; `PASCAL_SCENE_STORE` forces either. Schema and the atomic
`save_scene` function live in `supabase/migrations/`. Rationale and the
rejected alternatives: [0007](../decisions/0007-hosted-scene-store-on-supabase.md).

**The deploy is not fixed until someone applies the migration to a Supabase
project and sets `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` in Vercel.** The
code change alone leaves it on SQLite. Steps: DEPLOY.md → "Scene storage".

## Prevent it next time
`packages/mcp/src/storage/supabase-scene-store.integration.test.ts` saves a
scene, throws the store away as a cold start would, and reads it back. It skips
without credentials, so run it against a scratch project:

```bash
SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... bun test integration
```

Not yet wired into CI — that needs a scratch project and its keys as repo
secrets.
