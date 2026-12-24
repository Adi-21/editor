import type { Metadata, Viewport } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'MetaSiti. Draw the plan. Walk the home.',
  description:
    'Draw to scale in your browser. Switch to 3D and walk through the home with your client.',
}

export const viewport: Viewport = {
  themeColor: '#E4E0F3',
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
      <body>{children}</body>
    </html>
  )
}
