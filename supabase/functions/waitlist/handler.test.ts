import { describe, expect, test } from 'bun:test'
import { type Deps, type Entry, handleWaitlist, type JoinResult, parseEntry } from './handler'

const SITE = 'https://metasiti.com'
const good = { name: ' Asha ', email: 'asha@example.com', phone: '+91 98765 43210', role: 'Architect' }

function deps(result: JoinResult | Error = 'joined') {
  const calls: Array<{ entry: Entry; ipHash: string }> = []
  const d: Deps = {
    allowedOrigins: [SITE],
    hashIp: async (ip) => `hash:${ip}`,
    join: async (entry, ipHash) => {
      calls.push({ entry, ipHash })
      if (result instanceof Error) throw result
      return result
    },
  }
  return { d, calls }
}

const post = (body: unknown, origin = SITE) =>
  new Request('http://fn/waitlist', {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json', 'x-forwarded-for': '1.2.3.4, 10.0.0.1' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })

describe('waitlist endpoint', () => {
  test('answers the statuses the form reads', async () => {
    for (const [result, status] of [
      ['joined', 201],
      ['duplicate', 409],
      ['invalid', 422],
      ['rate_limited', 429],
    ] as const) {
      expect((await handleWaitlist(post(good), deps(result).d)).status).toBe(status)
    }
  })

  test('trims the entry and hashes the first forwarded IP', async () => {
    const { d, calls } = deps()
    await handleWaitlist(post(good), d)
    expect(calls).toEqual([
      { entry: { ...good, name: 'Asha' } as Entry, ipHash: 'hash:1.2.3.4' },
    ])
  })

  test('rejects bad input before touching the database', async () => {
    const { d, calls } = deps()
    for (const bad of [
      { ...good, email: 'nope' },
      { ...good, phone: 'abc' },
      { ...good, phone: '((((((((' },
      { ...good, role: 'CEO' },
      { ...good, name: '   ' },
      { ...good, name: 'x'.repeat(121) },
    ]) {
      expect((await handleWaitlist(post(bad), d)).status).toBe(422)
    }
    expect((await handleWaitlist(post('{not json'), d)).status).toBe(400)
    expect((await handleWaitlist(post('x'.repeat(5000)), d)).status).toBe(413)
    expect(calls).toHaveLength(0)
  })

  test('only the site gets CORS; other sites are refused', async () => {
    const preflight = (origin: string) =>
      handleWaitlist(new Request('http://fn/waitlist', { method: 'OPTIONS', headers: { origin } }), deps().d)
    const ok = await preflight(SITE)
    expect(ok.status).toBe(204)
    expect(ok.headers.get('access-control-allow-origin')).toBe(SITE)
    expect((await preflight('https://evil.example')).status).toBe(403)

    const { d, calls } = deps()
    expect((await handleWaitlist(post(good, 'https://evil.example'), d)).status).toBe(403)
    expect(calls).toHaveLength(0)
  })

  test('a database failure is a 500, which the form shows as "try again"', async () => {
    expect((await handleWaitlist(post(good), deps(new Error('down')).d)).status).toBe(500)
  })

  test('role may be missing or null', () => {
    expect(parseEntry({ ...good, role: null })?.role).toBeNull()
    const { role: _, ...noRole } = good
    expect(parseEntry(noRole)?.role).toBeNull()
  })
})
