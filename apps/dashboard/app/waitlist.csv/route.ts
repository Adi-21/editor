import { type NextRequest, NextResponse } from 'next/server'
import { toCsv } from '@/lib/csv'
import { createClient } from '@/lib/supabase'
import { isTeamMember, queryWaitlist } from '@/lib/waitlist'

// ponytail: one request, capped at 50k rows; page through with .range() if the list outgrows it.
const EXPORT_LIMIT = 50_000

export async function GET(request: NextRequest) {
  const supabase = await createClient()
  if (!(await isTeamMember(supabase))) return new NextResponse('Forbidden', { status: 403 })

  const { data, error } = await queryWaitlist(
    supabase,
    request.nextUrl.searchParams.get('q') ?? '',
    EXPORT_LIMIT,
  )
  if (error) return new NextResponse(error.message, { status: 500 })

  const csv = toCsv(
    ['joined_at', 'name', 'email', 'phone', 'role'],
    (data ?? []).map((e) => [e.created_at, e.name, e.email, e.phone, e.role]),
  )
  const date = new Date().toISOString().slice(0, 10)
  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="waitlist-${date}.csv"`,
      'Cache-Control': 'no-store',
    },
  })
}
