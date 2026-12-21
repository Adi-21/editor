---
id: 0009
title: Version history is append-only; routine autosaves are drafts
status: accepted
date: 2026-12-16
deciders: @adityacubicles45
---

## Context

`P1-K01` asks for autosave and version history with restore. Autosave already
existed in `use-auto-save.ts` (one-second debounce) but the editor pointed it at
`PUT /api/scenes/[id]`, the checkpoint path, so every pause bumped the version
and wrote a `scene_revisions` row. An hour's work produced hundreds of
near-identical versions, which is the same as no history: the one version a
person wants is unfindable among them.

The Phase 1 exit criterion is "no lost work". Restore is where that is won or
lost — a restore that rewinds trades one kind of lost work for another.

## Decision

Two save kinds, one history rule.

- Routine autosaves are **drafts**: `POST /api/scenes/[id]/autosave`, same
  version, no history row, graph persisted within a second as before.
- A **checkpoint** is cut on the first save after five minutes of editing, and
  by any deliberate save. Those are what history lists.
- **Restore writes the old graph as a new checkpoint.** It never rewinds, never
  deletes, never rewrites. The version being restored over stays in the list,
  so a restore is undone by restoring the version before it.
- Revisions carry `author_kind` (`user` / `mcp` / `system`) and
  `restored_from_version`, so history can say who did it and where a graph came
  from.

## Why (and the alternatives we rejected)

- **Checkpoint every autosave** → rejected: unreadable history, and the storage
  cost is a full graph per keystroke-pause.
- **Rewind on restore** (truncate later versions) → rejected: it destroys work
  to recover work, and the undo for a misclicked restore is then a support
  question rather than a button.
- **Keep every version but hide most in the UI** → rejected: the filter becomes
  the feature, and the cost of writing them is still paid.
- **A user-pressed "save a version" button instead of a cadence** → not
  rejected, deferred. The cadence must work for someone who never presses
  anything; a manual checkpoint can sit on top of it later.

## Consequences

- The head row is now the live draft and history is the record — reading
  `scenes.graph_json` gives you unsaved-looking state, which is correct.
- Five minutes is a guess. If people lose work inside that window, the number
  drops; it is one constant in `scene-loader.tsx`.
- `SceneStore.listRevisions` / `getRevision` are optional methods, so the
  in-memory test stores stay valid without them; routes answer `501` when the
  backend has no history.
- Pruning old revisions is now a real question for later: nothing deletes them,
  and a graph can be 10 MB. Not Phase 1's problem, but it is ours.
