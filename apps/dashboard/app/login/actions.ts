'use server'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase'

export async function sendLink(formData: FormData) {
  const email = String(formData.get('email') ?? '').trim()
  if (!email) redirect('/login?error=email')

  const origin = (await headers()).get('origin') ?? ''
  const supabase = await createClient()
  // Only teammates who were invited get a link; nobody can sign themselves up here.
  await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false, emailRedirectTo: `${origin}/auth/callback` },
  })
  // Same answer either way, so the page doesn't reveal who is on the team.
  redirect('/login?sent=1')
}
