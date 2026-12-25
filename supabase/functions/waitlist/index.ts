// Supabase Edge Function: POST /functions/v1/waitlist. See ./handler.ts.
import { type Entry, handleWaitlist, type JoinResult } from './handler.ts'

const url = Deno.env.get('SUPABASE_URL')!
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
// Comma-separated, e.g. https://metasiti.com,https://www.metasiti.com
const allowedOrigins = (Deno.env.get('WAITLIST_ALLOWED_ORIGINS') ?? '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)
// The service key is secret and always set, so it doubles as the IP-hash salt.
const salt = Deno.env.get('WAITLIST_IP_SALT') ?? serviceKey

async function hashIp(ip: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${ip}`))
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

async function join(entry: Entry, ipHash: string): Promise<JoinResult> {
  const res = await fetch(`${url}/rest/v1/rpc/join_waitlist`, {
    method: 'POST',
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      p_name: entry.name,
      p_email: entry.email,
      p_phone: entry.phone,
      p_role: entry.role,
      p_ip_hash: ipHash,
    }),
  })
  if (!res.ok) throw new Error(`join_waitlist ${res.status}: ${await res.text()}`)
  return (await res.json()) as JoinResult
}

Deno.serve((req) => handleWaitlist(req, { allowedOrigins, join, hashIp }))
