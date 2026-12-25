export const WAITLIST_URL = '/waitlist'
export const CONTACT_URL = process.env.NEXT_PUBLIC_CONTACT_URL ?? '#'
export const PRIVACY_URL = process.env.NEXT_PUBLIC_PRIVACY_URL ?? '#'

/** Where the waitlist form posts. The README says what it sends and what it expects back. */
export const WAITLIST_ENDPOINT = process.env.NEXT_PUBLIC_WAITLIST_ENDPOINT ?? '/api/waitlist'

export const SITE_URL = 'https://metasiti.com'

/** The social channels in the footer, in the order shown. Also listed for search engines in app/layout.tsx. */
export const SOCIAL = {
  instagram: 'https://www.instagram.com/metasitii/',
  linkedin: 'https://www.linkedin.com/company/metasiti',
  x: 'https://x.com/Metasitii',
}

export const X_HANDLE = '@Metasitii'
