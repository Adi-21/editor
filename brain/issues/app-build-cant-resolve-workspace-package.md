---
title: App build fails on a fresh clone with "Can't resolve '@pascal-app/mcp/storage'"
status: solved
area: build, setup
roadmap: F-06
reported: 2026-12-10 by @adi-21
solved: 2026-12-10 by @adi-21
---

## Symptom
After `bun install` on a fresh clone, `cd apps/editor && bun run build` fails:

```
Error: Turbopack build failed with 2 errors:
./workspace/editor/apps/editor/lib/scene-store-server.ts:15:26
Module not found: Can't resolve '@pascal-app/mcp/storage'
```

Typechecking `packages/editor` also reports stale or missing `@pascal-app/viewer` types until the viewer is built (see [viewer-types-stale-after-edit](viewer-types-stale-after-edit.md)).

## Root cause
The workspace packages (`core`, `viewer`, `nodes`, `mcp`) are consumed through their built `dist/` output. A fresh clone has no `dist/`, and building only `apps/editor` doesn't build them.

## Tried (and failed)
- `cd apps/editor && bun run build` straight after install → the error above.

## Solution
Build through turbo, which builds the dependencies first:

```bash
bunx turbo run build --filter=editor   # packages, then the editor app (cached after the first run)
```

Running `bun run build` at the repo root also works, but it builds every app, `ifc-converter` included. `bun dev` at the root is fine as is, because its turbo task depends on `^build`.

**Also seen on @adi-21's machine:** Next warns that it "inferred your workspace root, but it may not be correct". That's because of stray lockfiles in the home folder (`~/bun.lock`, `~/package-lock.json`). It's harmless, but deleting those files (if they're unused) or setting `turbopack.root` silences it.

## Prevent it next time
`AGENTS.md` now says to validate with `bunx turbo run build --filter=editor`. CI (F-06) should run the same command on every PR.
