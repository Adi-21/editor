# MetaSiti landing page

The public page for metasiti.com: the scroll film of the house, the 3D tower you can walk through, and the waitlist call to action. It is its own app and shares no code with `apps/editor`.

## Run it

From the repo root:

```bash
bun install
bun run --cwd apps/landing-page dev
```

It opens on http://localhost:3004. To check a change, run `bunx turbo run build --filter=landing-page` from the root.

## What still needs connecting

| Feature | Today | Where |
|---|---|---|
| Join the waitlist | Three buttons, no form. They scroll to the last section, and the one in that section goes nowhere. | `WAITLIST_URL` in `app/page.tsx`, `waitlist` prop in `components/film.tsx`, `#early-access` section |
| Contact | Link to `#` | `CONTACT_URL` in `app/page.tsx` |
| Privacy | Link to `#`, no page yet. Needed before we collect emails. | `PRIVACY_URL` in `app/page.tsx` |
| Analytics | None | |

Each link can be set without a code change through `NEXT_PUBLIC_WAITLIST_URL`, `NEXT_PUBLIC_CONTACT_URL` and `NEXT_PUBLIC_PRIVACY_URL`. They are read at build time.

### Connecting the waitlist to the database

- There is no waitlist table yet. Migrations live in `supabase/migrations/`.
- **The page is a static export** (`output: 'export'` in `next.config.ts`), so Next.js API routes and server actions do not run here. The form has to post to something that runs elsewhere, such as a Supabase Edge Function or a Cloudflare Worker, or this app has to stop being a static export.
- The page's code is public, so the Supabase service role key must never be used in it.
- The table holds email addresses. Visitors must not be able to read it, and the endpoint needs a rate limit or a bot check.
- The form needs states for sending, joined, already joined, invalid email and failed.
- The page promises "We'll email you once when access opens."

## Where things are

| Path | What it is |
|---|---|
| `app/page.tsx` | Page sections and links |
| `app/globals.css` | All styles and the brand colours |
| `components/film.tsx` | The scroll film |
| `components/hero-dock.tsx` | The 2D / 3D / Walk switch in the hero |
| `components/reel.ts` | Plays the photoreal footage frame by frame |
| `components/house/` | The 3D house in the film |
| `components/tower.tsx`, `components/tower/` | The tower: pick a floor, see the plan, walk a home |
| `public/img/hero-*.webp` | Stills of the hero, shown until the 3D is ready. Retake them if the hero's camera or framing changes. |
| `public/` | Models, textures, skies, footage and fonts |

Brand rules come from the team's Figma file: Instrument Sans only, and the colours at the top of `globals.css`. Copy is short, in sentence case, with no em dashes and no country names.

## Deploy

Not deployed yet. `wrangler.jsonc` is set up to serve the built files on Cloudflare as a Worker named `metasiti`. Run both from this folder:

```bash
bun run build
bunx wrangler@4 deploy
```

Build with the command above, not through turbo: a turbo cache hit does not restore `out/`.

## Before it goes public

- The tower's floor plans follow a real developer's brochure. We need permission, or our own plans.
- Five models are CC BY 4.0 and must be credited. The credits are in `public/credits.txt`, which nothing on the page links to yet.
