---
name: brain
description: Load and update the team brain (ROADMAP.md + brain/). Use when starting work on a roadmap item, when you hit or solve a non-obvious problem, run an experiment, make a lasting decision, or have a feature idea, and always before ending a work session.
---

The team brain is how teammates and their agents know who is doing what, how far it has got, and what was learned. Rules and the folder map are in `brain/README.md`; read it once per session.

## Who am I?

Your handle is the teammate's GitHub username in lowercase. Get it from `git config user.name` (or `gh api user -q .login`), and match it to a file in `brain/people/`. If no file exists, copy `brain/people/_template.md` to `brain/people/<handle>.md`. If you can't tell who the user is, ask once.

## A. Starting a task

1. Find the item in `ROADMAP.md` by its ID (e.g. `P1-B01`). If the user's request matches no item, say so and suggest one, or write an idea (step C4).
2. Read the item's row, its section's exit criteria, and the **Guardrails** (G1–G13). Note which guardrails the task touches.
3. Read `brain/people/<handle>.md`, plus the newest entries in `brain/log/<this month>/<handle>.md`.
4. Search the brain for the area: `grep -ril "<2–3 keywords from the task>" brain/`. Read the matching issues, decisions and experiments. Don't repeat a failed experiment without saying what's different this time.
5. Claim the item: set its *Owner* to the handle and *Status* to `in-progress` in `ROADMAP.md`. If someone else already owns it, stop and tell the user.
6. Give the user a short summary: what's known, the relevant past issues or decisions, and the guardrails in play.

## B. While working

Write an entry when the moment happens, not at the end. Copy the folder's `_template.md`:

- **Stuck for more than 15 minutes, or a surprising root cause** → `brain/issues/<slug>.md`. Paste the exact error text. If a matching issue exists, update it instead.
- **Trying something with an uncertain outcome** (a library, an AI model, an algorithm, a UX variant) → `brain/experiments/<slug>.md` with `status: running`. Close it with a verdict, including when it failed.
- **A choice with lasting impact** (a data shape, a dependency, an API, a convention) → `brain/decisions/NNNN-<slug>.md`, using the next free number. To change an old decision, write a new one and set the old one's `status: superseded by NNNN`.
- **An idea outside the current task** → `brain/ideas/<slug>.md` with `status: new`. Don't add it to ROADMAP yourself.

## C. Before ending the session (always)

1. **Log:** at the top of `brain/log/YYYY-MM/<handle>.md` (create the month folder if needed), add an entry using `brain/log/_template.md`. Keep it factual: file paths, results, numbers, links.
2. **Person file:** rewrite the Now, Next, Blocked and Recently done sections of `brain/people/<handle>.md` to match reality.
3. **ROADMAP:** update the item's *Status* (`in-progress` / `blocked` / `review` / `done`), and add the PR number to the item text when there is one. If a `?` in the *Today* column turned out to be known, fill it in.
4. **Close the loop:** set solved issues to `status: solved` with the solution, and give finished experiments a verdict.
5. **Commit** the brain changes in the same PR as the code they describe. If there's no code change, make a separate `brain:` commit (only when the user wants commits).

## Writing rules

- Absolute dates (`2026-12-10`). Never relative.
- Facts, not narration. Link `path/to/file.ts:123`, commits and PRs.
- Never delete or rewrite a teammate's entries; mark them superseded instead.
- No secrets, tokens, customer personal data or private client details.
- Keep each entry short. The next reader is in a hurry.
