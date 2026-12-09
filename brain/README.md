# Team Brain

The shared memory of the Beeaver codebase, for teammates and their agents (Claude Code, Codex, Cursor).

[`ROADMAP.md`](../ROADMAP.md) says **what** we build and who owns it. The brain records **how it's going**: what each of us is doing, how far we've got, what's blocking us, what broke and how we fixed it, what we tried, what we decided, and new ideas.

If a teammate (or their agent) will need to know it tomorrow, it goes here. Not in your head, not in chat, and not in Claude's private memory.

> Claude Code's own auto-memory lives on one laptop and nobody else sees it. Keep personal preferences there; anything about the product or codebase goes in `brain/`.

## The loop (every task)

1. **Before you start**
   - Read the ROADMAP item and the Guardrails.
   - Read your `people/<handle>.md`.
   - Search the brain for the area you're touching: `grep -ril "<keyword>" brain/`.
   - Claim the item in ROADMAP (owner + `in-progress`).
2. **While you work**, write an entry as soon as it happens:
   - Stuck for more than 15 minutes, or something surprising → `issues/`
   - Trying something whose outcome is uncertain → `experiments/`
   - Choosing between approaches with lasting impact → `decisions/`
   - A feature or improvement worth doing later → `ideas/`
3. **Before you stop** (end of every session):
   - Add an entry to `log/YYYY-MM/<handle>.md`.
   - Refresh `people/<handle>.md`.
   - Update the item's status in ROADMAP.

**Agents:** run the `brain` skill (`.agents/skills/brain/SKILL.md`). It walks through all of the above.

## Map

| Folder | What goes in | File naming | Edited by |
|---|---|---|---|
| `people/` | Each person's current state: Now, Next, Blocked, Recently done | `<handle>.md` | Only its owner |
| `log/` | Session history: what was done, the result, what got in the way, what's next | `log/YYYY-MM/<handle>.md`, newest entry on top | Only its owner (append) |
| `issues/` | Problems and their fixes: symptom, root cause, failed attempts, solution | `<slug>.md` | Anyone; update the existing file instead of duplicating |
| `experiments/` | Spikes and prototypes: hypothesis, setup, result, verdict (failures included) | `<slug>.md` | Whoever runs it |
| `decisions/` | Choices with lasting impact, and why (ADRs) | `NNNN-<slug>.md` (next free number) | Anyone; supersede, never rewrite |
| `ideas/` | Proposals for new features; they become ROADMAP items at triage | `<slug>.md` | Anyone |

Each folder has a `_template.md`. Copy it to start a new entry.

**Your handle** is your GitHub username in lowercase (e.g. `adi-21`).

## Rules

- **Facts, not narration.** Write what happened, the numbers, and links to `path/to/file.ts:123`, commits and PRs.
- **Absolute dates** (`2026-12-10`), never "yesterday" or "last week".
- **Search before writing.** If an issue already exists, add to it.
- **Paste exact error text** into issues, so the next person's grep finds it.
- **Failures are valuable.** Record failed experiments and dead ends; they save the next person days.
- **Never delete a teammate's entry.** Mark it outdated (`status: superseded`, or "Superseded by …").
- **No secrets.** No tokens, passwords, customer personal data or private client details.
- **Commit brain updates in the same PR as the code they describe**, so the brain and the code never disagree.

## Weekly ritual (15 minutes, whole team)

1. **Ideas:** triage every `ideas/*` with `status: new`. Accept it (give it a ROADMAP ID), park it, or reject it, with one line of reasoning.
2. **Blockers:** go through every `blocked` item in ROADMAP and every `open` issue older than a week.
3. **Stale claims:** an `in-progress` item with no log entry for 14 days goes back to `todo` unless its owner speaks up.
4. **Phase gate:** once the current phase is about 70% `done`, schedule the session that details the next phase.
