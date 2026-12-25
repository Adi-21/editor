import type { Metadata, Viewport } from 'next'
import { Analytics } from '@/components/analytics'
import { SITE_URL, SOCIAL, X_HANDLE } from '@/components/links'
import './globals.css'

const TITLE = 'MetaSiti. Draw the plan. Walk the home.'
const DESCRIPTION =
  'Draw to scale in your browser. Switch to 3D and walk through the home with your client.'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  applicationName: 'MetaSiti',
  alternates: { canonical: '/' },
  // Link previews on WhatsApp, LinkedIn, X and the rest. public/og.jpg is 1200 × 630, under 300 KB.
  openGraph: {
    type: 'website',
    url: '/',
    siteName: 'MetaSiti',
    title: TITLE,
    description: DESCRIPTION,
    images: [
      { url: '/og.jpg', width: 1200, height: 630, alt: 'MetaSiti: draw the plan, walk the home' },
    ],
  },
  twitter: { card: 'summary_large_image', site: X_HANDLE, creator: X_HANDLE },
}

// Tells search engines who runs the site and which social profiles are ours.
const ORGANIZATION = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'MetaSiti',
  url: SITE_URL,
  logo: `${SITE_URL}/brand/metasiti-logo.png`,
  sameAs: Object.values(SOCIAL),
}

export const viewport: Viewport = {
  themeColor: '#FBF7F1',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link
          as="font"
          crossOrigin="anonymous"
          href="/fonts/InstrumentSans-latin.woff2"
          rel="preload"
          type="font/woff2"
        />
      </head>
      <body>
        <script
          // biome-ignore lint/security/noDangerouslySetInnerHtml: static JSON-LD built from constants above
          dangerouslySetInnerHTML={{ __html: JSON.stringify(ORGANIZATION) }}
          type="application/ld+json"
        />
        {children}
        <Analytics />
      </body>
    </html>
  )
}
