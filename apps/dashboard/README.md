# MetaSiti team dashboard

Internal app for the team. Today it shows the waitlist: search, and export to CSV. More sections get added as pages next to `app/page.tsx`.

It reads the Supabase project shared with the scene store, **as the signed-in teammate**: no service key, every read goes through row level security. The rules live in `supabase/migrations/20261225090000_waitlist.sql` and decision [0022](../../brain/decisions/0022-waitlist-and-team-dashboard.md).

## Run it

```bash
cp .env.example .env.local   # Supabase URL + publishable key
bun run dev                  # http://localhost:3005
```

Against a local Supabase (`supabase start` at the repo root), use the URL and publishable key it prints; sign-in emails land in Mailpit at http://127.0.0.1:54324.

## Who can get in

Two steps per teammate, both in the Supabase dashboard:

1. **Authentication → Users → Invite user** with their email. Sign-in links go only to existing users (`shouldCreateUser: false`), so nobody can sign themselves up.
2. **SQL editor:** `insert into public.team_members (email) values ('name@example.com');` (lowercase). Without this they can sign in but see nothing.

Add the dashboard's `/auth/callback` URL to **Authentication → URL Configuration → Redirect URLs** (locally it's in `supabase/config.toml`).

## Where things are

| Path | What it is |
|---|---|
| `proxy.ts` | Refreshes the session on every request; sends signed-out visitors to `/login` |
| `app/login/` | Email a sign-in link |
| `app/auth/callback/route.ts` | Swaps the link's code for a session cookie |
| `app/page.tsx` | Waitlist table and search |
| `app/waitlist.csv/route.ts` | CSV export (spreadsheet formulas defused, `lib/csv.ts`) |
| `lib/waitlist.ts` | The waitlist query and the team check |
| `app/design/` | The MetaSiti component gallery (`@pascal-app/ui`), every component and state. Open without signing in: `/design` |

## Hosting

It needs a server (sessions, `proxy.ts`), so it can't be a static export like the landing page. Any Next.js host works; set the two env vars there and add its callback URL to Supabase.
