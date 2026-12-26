# MetaSiti landing page

The public page for metasiti.com: the scroll film of the house, the 3D tower you can walk through, and the waitlist page at `/waitlist`. It is its own app and shares no code with `apps/editor`.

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
| Join the waitlist | Connected: the `waitlist` Supabase Edge Function (`supabase/functions/waitlist/`) saves entries. Set `NEXT_PUBLIC_WAITLIST_ENDPOINT` to `https://<project>.supabase.co/functions/v1/waitlist` at build time; without it the form posts to `/api/waitlist`, which doesn't exist on a static export. | `WAITLIST_ENDPOINT` in `components/links.ts` |
| Social channels | Four icons in the footer, each a link to `#` | `SOCIAL` in `components/links.ts` |
| Contact | Link to `#` | `CONTACT_URL` in `components/links.ts` |
| Privacy | Link to `#`, no page yet. Needed before we collect emails and phone numbers. | `PRIVACY_URL` in `components/links.ts` |
| Analytics | None | |

`NEXT_PUBLIC_WAITLIST_ENDPOINT`, `NEXT_PUBLIC_CONTACT_URL` and `NEXT_PUBLIC_PRIVACY_URL` set those three without a code change. They are read at build time.

### Connecting the waitlist to the database

The form sends one request and reads only the status of the answer:

```
POST /api/waitlist            (or NEXT_PUBLIC_WAITLIST_ENDPOINT)
Content-Type: application/json

{ "name": "…", "email": "…", "phone": "+1 555 010 0199", "role": "Architect" }
```

`role` is one of `Architect`, `Interior designer`, `Developer or builder`, `Homeowner`, `Other`, or `null` when none is picked. The form checks itself with the zod schema `Entry` in `components/waitlist-form.tsx` before it sends. `name`, `email` and `phone` are trimmed and never empty. `phone` is 7 to 20 digits, spaces, `+`, `-`, `.` and brackets, as the visitor typed it.

| Answer | What the visitor sees |
|---|---|
| Any 2xx | "You're on the list." |
| 409 | "You're already on the list." |
| 400 or 422 | "That email doesn't look right." under the email field |
| Anything else, or no answer | "We couldn't add you just now. Try again in a moment." |

- **Done (decision 0022):** the `waitlist` table and `join_waitlist` (`supabase/migrations/20261225090000_waitlist.sql`) and the `waitlist` Edge Function: server-side checks, CORS for `WAITLIST_ALLOWED_ORIGINS`, 10 attempts per IP per hour, 409 for a repeat email. The team reads entries in `apps/dashboard`. The notes below are the requirements it was built to.
- **The page is a static export** (`output: 'export'` in `next.config.ts`), so Next.js API routes and server actions do not run here. The endpoint has to run elsewhere, such as a Supabase Edge Function or a Cloudflare Worker, or this app has to stop being a static export. On another origin it must allow this site's origin and the `Content-Type` header (CORS).
- The page's code is public, so the Supabase service role key must never be used in it.
- The table holds names, email addresses and phone numbers. Visitors must not be able to read it, and the endpoint needs a rate limit or a bot check. Check the email again on the server: the browser's check can be skipped.
- The page promises "We'll email you once when access opens."

## Where things are

| Path | What it is |
|---|---|
| `app/page.tsx` | The home page's sections |
| `app/waitlist/page.tsx`, `components/waitlist-form.tsx` | The waitlist page and its form |
| `components/links.ts` | Every outside link: waitlist endpoint, social channels, Contact, Privacy |
| `components/footer.tsx` | The footer on both pages |
| `app/globals.css` | All styles and the brand colours |
| `components/film.tsx` | The scroll film |
| `components/hero-dock.tsx` | The 2D / 3D / Walk switch in the hero |
| `components/reel.ts` | Plays the photoreal footage frame by frame |
| `public/media/house/` | That footage: 61 frames at 1920×1080, upscaled from a 1280×720 clip |
| `public/media/house-tall/` | The middle 756 px of those frames, full height, for phones held upright. Cut them again if the frames change. |
| `components/house/` | The 3D house in the film |
| `components/ask.tsx`, `components/ask/sound.ts` | The "Ask MetaSiti" showing: a chat that types four requests and builds the house, with its sounds |
| `components/house/stage.ts` | How the showing borrows the film's one 3D house instead of building a second |
| `components/tower.tsx`, `components/tower/` | The tower: pick a floor, see the plan, walk a home |
| `public/img/hero-*.webp` | Stills of the hero, shown until the 3D is ready. Retake them if the hero's camera or framing changes. |
| `public/` | Models, textures, skies, footage and fonts |

Brand rules come from the team's Figma file: Instrument Sans only, and the colours at the top of `globals.css`. Copy is short, in sentence case, with no em dashes and no country names.

## Deploy

Live on https://metasiti.com since 2026-12-26: a Cloudflare Worker named `metasiti` serving the built files, on the letsgoometasiti Cloudflare account; `wrangler.jsonc` attaches `metasiti.com` and `www.metasiti.com`. Build with the waitlist endpoint, then deploy, both from this folder:

```bash
NEXT_PUBLIC_WAITLIST_ENDPOINT=https://zctngmdubhhiaguwkutc.supabase.co/functions/v1/waitlist bun run build
bunx wrangler@4 deploy
```

Build with the command above, not through turbo: a turbo cache hit does not restore `out/`.

## Before it goes public

- The tower's floor plans follow a real developer's brochure. We need permission, or our own plans.
- Five models are CC BY 4.0 and must be credited. The credits are in `public/credits.txt`, which nothing on the page links to yet.
