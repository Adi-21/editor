/**
 * Minimal PostgREST transport for the Supabase-backed scene store.
 *
 * Hand-rolled instead of `@supabase/supabase-js` because the store needs five
 * table calls and one RPC: the client's auth, realtime and storage modules
 * would be dead weight in a serverless function, and `packages/mcp` stays
 * free of runtime dependencies beyond the MCP SDK and zod.
 */

export interface PostgrestConfig {
  /** Supabase project URL, e.g. https://abc.supabase.co (no trailing slash). */
  url: string
  /** Service-role key. Server-side only — it bypasses row level security. */
  key: string
  /** Per-request timeout in ms. Defaults to 10000. */
  timeoutMs?: number
  /** Injectable for tests. Defaults to global fetch. */
  fetch?: typeof fetch
}

export type PostgrestFilter = readonly [column: string, operator: string, value: string | number]

export interface PostgrestSelectOptions {
  columns?: string
  filters?: readonly PostgrestFilter[]
  order?: string
  limit?: number
}

export class PostgrestError extends Error {
  readonly status: number
  /** Postgres SQLSTATE or PostgREST error code, when the response carried one. */
  readonly code: string | null
  readonly details: string | null

  constructor(status: number, code: string | null, message: string, details: string | null) {
    super(message)
    this.name = 'PostgrestError'
    this.status = status
    this.code = code
    this.details = details
  }
}

interface PostgrestErrorBody {
  code?: string
  message?: string
  details?: string
  hint?: string
}

export class PostgrestClient {
  private readonly baseUrl: string
  private readonly key: string
  private readonly timeoutMs: number
  private readonly fetchImpl: typeof fetch

  constructor(config: PostgrestConfig) {
    this.baseUrl = `${config.url.replace(/\/+$/, '')}/rest/v1`
    this.key = config.key
    this.timeoutMs = config.timeoutMs ?? 10_000
    this.fetchImpl = config.fetch ?? globalThis.fetch
  }

  async select<T>(table: string, opts: PostgrestSelectOptions = {}): Promise<T[]> {
    const query = new URLSearchParams()
    query.set('select', opts.columns ?? '*')
    for (const [column, operator, value] of opts.filters ?? []) {
      query.append(column, `${operator}.${value}`)
    }
    if (opts.order) query.set('order', opts.order)
    if (opts.limit !== undefined) query.set('limit', String(opts.limit))
    return this.request<T[]>('GET', `${table}?${query.toString()}`)
  }

  async selectOne<T>(table: string, filters: readonly PostgrestFilter[]): Promise<T | null> {
    const rows = await this.select<T>(table, { filters, limit: 1 })
    return rows[0] ?? null
  }

  async insert<T>(table: string, row: Record<string, unknown>): Promise<T> {
    const rows = await this.request<T[]>('POST', table, row, { Prefer: 'return=representation' })
    const inserted = rows[0]
    if (!inserted) throw new PostgrestError(500, null, `Insert into ${table} returned no row`, null)
    return inserted
  }

  async update<T>(
    table: string,
    patch: Record<string, unknown>,
    filters: readonly PostgrestFilter[],
  ): Promise<T[]> {
    const query = new URLSearchParams()
    for (const [column, operator, value] of filters) {
      query.append(column, `${operator}.${value}`)
    }
    return this.request<T[]>('PATCH', `${table}?${query.toString()}`, patch, {
      Prefer: 'return=representation',
    })
  }

  /** Returns the rows that were deleted, so callers can detect a no-op. */
  async delete<T>(table: string, filters: readonly PostgrestFilter[]): Promise<T[]> {
    const query = new URLSearchParams()
    for (const [column, operator, value] of filters) {
      query.append(column, `${operator}.${value}`)
    }
    const rows = await this.request<T[]>('DELETE', `${table}?${query.toString()}`, undefined, {
      Prefer: 'return=representation',
    })
    return rows ?? []
  }

  async rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
    return this.request<T>('POST', `rpc/${fn}`, args)
  }

  private async request<T>(
    method: string,
    path: string,
    body?: unknown,
    extraHeaders: Record<string, string> = {},
  ): Promise<T> {
    const headers: Record<string, string> = {
      apikey: this.key,
      Authorization: `Bearer ${this.key}`,
      Accept: 'application/json',
      ...extraHeaders,
    }
    if (body !== undefined) headers['Content-Type'] = 'application/json'

    let response: Response
    try {
      response = await this.fetchImpl(`${this.baseUrl}/${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(this.timeoutMs),
      })
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err)
      throw new PostgrestError(0, 'network_error', `${method} ${path} failed: ${reason}`, null)
    }

    if (response.status === 204 || response.status === 205) {
      return undefined as T
    }

    const text = await response.text()
    if (!response.ok) {
      let parsed: PostgrestErrorBody = {}
      try {
        parsed = JSON.parse(text) as PostgrestErrorBody
      } catch {
        // Non-JSON error body (a gateway page, say) — fall back to the text.
      }
      throw new PostgrestError(
        response.status,
        parsed.code ?? null,
        parsed.message ?? text ?? `${method} ${path} failed with ${response.status}`,
        parsed.details ?? null,
      )
    }

    if (text.length === 0) return undefined as T
    return JSON.parse(text) as T
  }
}
