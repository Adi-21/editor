---
id: 0022
title: Waitlist sign-ups go through a Supabase Edge Function; the team reads them in a separate dashboard app through RLS
status: accepted
date: 2026-12-25
deciders: @rinkysiwach (asked for by the team in chat, 2026-12-25)
---

## Context
The landing page (`apps/landing-page`) is a static export with a finished waitlist form and no backend: every visitor was told "We couldn't add you just now." The team also asked for an internal dashboard with a login, starting small. Not a ROADMAP item; requested directly by the team.

## Decision
- **Data** (`supabase/migrations/20261225090000_waitlist.sql`, same project as scenes and assets): `waitlist` (unique on `lower(email)`), `waitlist_attempts` (salted IP hash, for the rate limit), `team_members` (dashboard allowlist). RLS on everywhere; the only policy lets team members read `waitlist`.
- **Writes:** `join_waitlist()` (security definer, service role only) does rate limit (10 per IP per hour), attempt log and insert in one transaction and returns `joined` / `duplicate` / `invalid` / `rate_limited`.
- **Endpoint:** Edge Function `waitlist` (`supabase/functions/waitlist/`), `verify_jwt = false`. CORS only for `WAITLIST_ALLOWED_ORIGINS`; re-checks the body like the form's zod `Entry`; maps results to the statuses the form reads (201 / 409 / 422 / 429). The handler has no imports so `bun test` runs it in CI.
- **Dashboard:** `apps/dashboard`, Next.js 16 + `@supabase/ssr`. Email sign-in links only for invited users (`shouldCreateUser: false`), plus `team_members` for access. Uses the publishable key and the user's session, never the service key. Waitlist table, search, CSV export with formulas defused.

## Why (and the alternatives we rejected)
- Cloudflare Worker → rejected: a second provider holding a Supabase secret.
- Making the landing page a server app → rejected: bigger change to its hosting for one form.
- Dashboard reading with the service key → rejected: one leaked env var would expose every entry; RLS keeps the check in the database.
- Dashboard inside `apps/editor` → rejected: different audience, and the editor is public.

## Consequences
- Adding a teammate = invite in Supabase Auth + one `team_members` row.
- New dashboard sections add pages to `apps/dashboard` and their own RLS policies keyed on `is_team_member()`.
- Still owed: a privacy page before collecting emails and phone numbers in production (landing README); a bot check (e.g. Turnstile) if the rate limit isn't enough; the "access opens" email itself; where the dashboard is hosted.
