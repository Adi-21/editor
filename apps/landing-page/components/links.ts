export const WAITLIST_URL = '/waitlist'
export const CONTACT_URL = process.env.NEXT_PUBLIC_CONTACT_URL ?? '#'
export const PRIVACY_URL = process.env.NEXT_PUBLIC_PRIVACY_URL ?? '#'

/** Where the waitlist form posts. The README says what it sends and what it expects back. */
export const WAITLIST_ENDPOINT = process.env.NEXT_PUBLIC_WAITLIST_ENDPOINT ?? '/api/waitlist'

/** The social channels in the footer, in the order shown. Paste each channel's address in place of '#'. */
export const SOCIAL = {
  instagram: '#',
  linkedin: '#',
  x: '#',
  youtube: '#',
}
