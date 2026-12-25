// The waitlist endpoint, kept free of Deno and npm imports so `bun test` can run it.
// Contract: apps/landing-page/README.md → "Connecting the waitlist to the database".

const ROLES = ['Architect', 'Interior designer', 'Developer or builder', 'Homeowner', 'Other']
// Same checks as `Entry` in apps/landing-page/components/waitlist-form.tsx; the browser's can be skipped.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE = /^[0-9 +().-]{7,20}$/
const MAX_BODY = 4096

export type Entry = { name: string; email: string; phone: string; role: string | null }
export type JoinResult = 'joined' | 'duplicate' | 'invalid' | 'rate_limited'

export type Deps = {
  allowedOrigins: string[]
  // Calls `join_waitlist` in the database
  join: (entry: Entry, ipHash: string) => Promise<JoinResult>
  hashIp: (ip: string) => Promise<string>
}

const STATUS: Record<JoinResult, number> = {
  joined: 201,
  duplicate: 409,
  invalid: 422,
  rate_limited: 429,
}

export function parseEntry(body: unknown): Entry | null {
  if (!body || typeof body !== 'object') return null
  const { name, email, phone, role } = body as Record<string, unknown>
  if (typeof name !== 'string' || typeof email !== 'string' || typeof phone !== 'string') return null
  const entry = { name: name.trim(), email: email.trim(), phone: phone.trim(), role: role ?? null }
  if (entry.name.length < 1 || entry.name.length > 120) return null
  if (entry.email.length > 254 || !EMAIL.test(entry.email)) return null
  if (!PHONE.test(entry.phone) || !/[0-9]/.test(entry.phone)) return null
  if (entry.role !== null && !ROLES.includes(entry.role as string)) return null
  return entry as Entry
}

export async function handleWaitlist(req: Request, deps: Deps): Promise<Response> {
  const origin = req.headers.get('origin') ?? ''
  const cors: Record<string, string> = deps.allowedOrigins.includes(origin)
    ? {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Max-Age': '86400',
        Vary: 'Origin',
      }
    : { Vary: 'Origin' }
  const reply = (status: number) => new Response(null, { status, headers: cors })

  if (req.method === 'OPTIONS') return reply(cors['Access-Control-Allow-Origin'] ? 204 : 403)
  if (req.method !== 'POST') return reply(405)
  // Browsers on other sites get no CORS headers, so they can't read the answer anyway;
  // refusing them outright also keeps their attempts out of the rate limit.
  if (origin && !cors['Access-Control-Allow-Origin']) return reply(403)

  const text = await req.text()
  if (text.length > MAX_BODY) return reply(413)
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    return reply(400)
  }
  const entry = parseEntry(body)
  if (!entry) return reply(422)

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
  try {
    return reply(STATUS[await deps.join(entry, await deps.hashIp(ip))])
  } catch (error) {
    console.error('waitlist join failed', error)
    return reply(500)
  }
}
