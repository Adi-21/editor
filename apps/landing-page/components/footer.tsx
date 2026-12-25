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
}

const EXPLORE = [
  { label: 'How it works', href: '/#draw' },
  { label: 'Editor', href: '/#editor' },
  { label: 'What you get', href: '/#what-you-get' },
  { label: 'Join the waitlist', href: '/waitlist' },
]

export function Footer() {
  return (
    <footer className="footer" role="contentinfo">
      <div className="wrap">
        <div className="footer__top">
          <div className="footer__brand">
            <Logo />
            <p>Draw the plan. Walk the home.</p>
          </div>

          <nav aria-labelledby="footer-explore" className="footer__col">
            <h2 className="footer__label" id="footer-explore">
              Explore
            </h2>
            <ul>
              {EXPLORE.map((link) => (
                <li key={link.href}>
                  <a href={link.href}>{link.label}</a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="footer__col">
            <h2 className="footer__label" id="footer-keys">
              Keys to connect
            </h2>
            <ul aria-labelledby="footer-keys" className="footer__keys">
              {(Object.keys(SOCIAL) as (keyof typeof SOCIAL)[]).map((channel) => (
                <li key={channel}>
                  <a
                    className="footer__key"
                    href={SOCIAL[channel]}
                    rel="me noopener noreferrer"
                    target="_blank"
                  >
                    <svg aria-hidden="true" height="18" viewBox="0 0 24 24" width="18">
                      {CHANNELS[channel].icon}
                    </svg>
                    <span>{CHANNELS[channel].name}</span>
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="footer__base">
          <p>© 2026 MetaSiti</p>
          <ul>
            <li>
              <a href={CONTACT_URL}>Contact</a>
            </li>
            <li>
              <a href={PRIVACY_URL}>Privacy</a>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  )
}
