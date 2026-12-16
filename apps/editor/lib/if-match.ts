/**
 * Reads an optimistic-concurrency version out of an `If-Match` header.
 *
 * Accepts `"<version>"`, weak `W/"<version>"`, or a bare number. `*` means
 * "any version", which for these routes is the same as not asking, so it
 * returns undefined.
 */
export function parseIfMatchVersion(raw: string | null): number | undefined {
  if (!raw) return undefined
  const trimmed = raw.trim()
  if (trimmed === '*') return undefined
  const match = trimmed.match(/^(?:W\/)?"([^"]+)"$/)
  const inner = match ? match[1] : trimmed
  if (!inner) return undefined
  const value = Number(inner)
  if (!(Number.isFinite(value) && Number.isInteger(value)) || value < 0) return undefined
  return value
}
