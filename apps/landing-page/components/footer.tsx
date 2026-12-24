import type { ReactNode } from 'react'
import { CONTACT_URL, PRIVACY_URL, SOCIAL } from './links'
import { Logo } from './logo'

const CHANNELS: Record<keyof typeof SOCIAL, { name: string; icon: ReactNode }> = {
  instagram: {
    name: 'Instagram',
    icon: (
      <>
        <rect
          fill="none"
          height="17"
          rx="5"
          stroke="currentColor"
          strokeWidth="1.9"
          width="17"
          x="3.5"
          y="3.5"
        />
        <circle cx="12" cy="12" fill="none" r="3.9" stroke="currentColor" strokeWidth="1.9" />
        <circle cx="16.9" cy="7.1" fill="currentColor" r="1.15" />
      </>
    ),
  },
  linkedin: {
    name: 'LinkedIn',
    icon: (
      <path
        d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452z"
        fill="currentColor"
      />
    ),
  },
  x: {
    name: 'X',
    icon: (
      <path
        d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"
        fill="currentColor"
      />
    ),
  },
  youtube: {
    name: 'YouTube',
    icon: (
      <path
        d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"
        fill="currentColor"
      />
    ),
  },
}

export function Footer() {
  return (
    <footer className="footer" role="contentinfo">
      <div className="wrap footer__wrap">
        <Logo light />
        <p>© 2026 MetaSiti</p>
        <ul className="footer__social">
          {(Object.keys(SOCIAL) as (keyof typeof SOCIAL)[]).map((channel) => (
            <li key={channel}>
              <a href={SOCIAL[channel]}>
                <svg aria-hidden="true" height="20" viewBox="0 0 24 24" width="20">
                  {CHANNELS[channel].icon}
                </svg>
                <span className="sr-only">MetaSiti on {CHANNELS[channel].name}</span>
              </a>
            </li>
          ))}
        </ul>
        <ul className="footer__links">
          <li>
            <a href={CONTACT_URL}>Contact</a>
          </li>
          <li>
            <a href={PRIVACY_URL}>Privacy</a>
          </li>
        </ul>
      </div>
    </footer>
  )
}
