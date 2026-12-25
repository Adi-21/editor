import type { SupabaseClient } from '@supabase/supabase-js'

export type WaitlistEntry = {
  id: number
  name: string
  email: string
  phone: string
  role: string | null
  created_at: string
}

export const PAGE_SIZE = 200

/** Newest first. `search` matches name, email or phone. RLS returns nothing to non-team users. */
export function queryWaitlist(supabase: SupabaseClient, search = '', limit = PAGE_SIZE) {
  let query = supabase
    .from('waitlist')
    .select('id, name, email, phone, role, created_at', { count: 'exact' })
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(limit)
  // PostgREST filter syntax treats , ( ) as separators; drop them from the search text.
  const term = search.replace(/[,()*%\\]/g, ' ').trim()
  if (term) query = query.or(`name.ilike.*${term}*,email.ilike.*${term}*,phone.ilike.*${term}*`)
  return query.returns<WaitlistEntry[]>()
}

export async function isTeamMember(supabase: SupabaseClient) {
  const { data } = await supabase.rpc('is_team_member')
  return data === true
}
