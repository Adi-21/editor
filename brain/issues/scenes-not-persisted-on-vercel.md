---
title: Saved scenes don't persist on the Vercel deployment
status: open
area: storage, deploy
roadmap: F-01
reported: 2026-12-10 by @adi-21
solved:
---

## Symptom
On the Vercel deployment, saved scenes disappear (seen after cold starts) or fail to save. The exact error text hasn't been captured yet. Add it here when you reproduce it.

## Root cause
The app gets its store from `apps/editor/lib/scene-store-server.ts` → `createSceneStore()` in `packages/mcp/src/storage/index.ts`. That's a **SQLite file** at `~/.pascal/data/pascal.db`, or at `PASCAL_DB_PATH` / `PASCAL_DATA_DIR` if set. Vercel functions have no persistent, shared disk: only a per-instance `/tmp` that gets wiped. So the data either never lands or doesn't outlive the instance.

Older notes said the store was in-memory. That was wrong; it's SQLite on local disk.

## Tried (and failed)
- Nothing yet.

## Solution
Planned under **F-01**: implement a hosted `SceneStore` (Postgres/Supabase or similar) behind the existing interface, choose it by environment, and keep SQLite for local dev.

## Prevent it next time
An integration test that saves a scene, restarts the store, and reloads the scene. Run it against the hosted adapter in CI.
