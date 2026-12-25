export const WAITLIST_URL = '/waitlist'
export const CONTACT_EMAIL = 'letsgoometasiti@gmail.com'
export const CONTACT_URL = process.env.NEXT_PUBLIC_CONTACT_URL ?? `mailto:${CONTACT_EMAIL}`
export const PRIVACY_URL = process.env.NEXT_PUBLIC_PRIVACY_URL ?? '/privacy'
/** Authors of the CC BY 4.0 models on the page; the licence asks for this credit. */
export const CREDITS_URL = '/credits.txt'

/** Google Analytics 4 measurement id (MetaSiti property, letsgoometasiti account). Public, so it lives here. Empty: no Google Analytics and no cookie question. */
export const GA_ID = process.env.NEXT_PUBLIC_GA_ID ?? 'G-GW7B8RX6CP'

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
