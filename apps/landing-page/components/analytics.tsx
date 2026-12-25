'use client'

import { useEffect, useState } from 'react'
import { GA_ID, PRIVACY_URL } from './links'

// Google Analytics only after the visitor allows it (see app/privacy). Cloudflare Web Analytics is
// cookieless and switched on in the Cloudflare dashboard, so it needs no code or question here.
const KEY = 'metasiti-analytics'
type Choice = 'granted' | 'denied'

function readChoice(): Choice | null {
  try {
    const value = localStorage.getItem(KEY)
    return value === 'granted' || value === 'denied' ? value : null
  } catch {
    return null
  }
}

function saveChoice(choice: Choice) {
  try {
    localStorage.setItem(KEY, choice)
  } catch {
    // Private windows can refuse storage: the choice then lasts for this visit only.
  }
}

let loaded = false
function loadGoogleAnalytics() {
  if (loaded || !GA_ID) return
  loaded = true
  const w = window as unknown as { dataLayer: unknown[]; gtag: (...args: unknown[]) => void }
  w.dataLayer = w.dataLayer || []
  w.gtag = function gtag() {
    // biome-ignore lint/complexity/noArguments: gtag reads the arguments object
    w.dataLayer.push(arguments)
  }
  w.gtag('js', new Date())
  w.gtag('config', GA_ID, { anonymize_ip: true })
  const script = document.createElement('script')
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`
  document.head.appendChild(script)
}

/** Ask once; the footer's Cookies link asks again. */
export function Analytics() {
  const [asking, setAsking] = useState(false)

  useEffect(() => {
    if (!GA_ID) return
    const choice = readChoice()
    if (choice === 'granted') loadGoogleAnalytics()
    if (choice === null) setAsking(true)
    const ask = () => setAsking(true)
    window.addEventListener('metasiti:cookies', ask)
    return () => window.removeEventListener('metasiti:cookies', ask)
  }, [])

  if (!asking) return null

  const choose = (choice: Choice) => {
    saveChoice(choice)
    if (choice === 'granted') loadGoogleAnalytics()
    else if (loaded) window.location.reload() // drops Google Analytics from this page
    setAsking(false)
  }

  return (
    <aside aria-label="Cookies" className="consent" role="dialog">
      <p>
        We would like to count visits with Google Analytics, which sets cookies.{' '}
        <a href={PRIVACY_URL}>How we use it</a>
      </p>
      <div className="consent__actions">
        <button className="consent__button" onClick={() => choose('denied')} type="button">
          No, thanks
        </button>
        <button
          className="consent__button consent__button--yes"
          onClick={() => choose('granted')}
          type="button"
        >
          Allow
        </button>
      </div>
    </aside>
  )
}

/** For the footer: opens the cookie question again. */
export function CookieSettings() {
  if (!GA_ID) return null
  return (
    <li>
      <button
        className="footer__cookies"
        onClick={() => window.dispatchEvent(new Event('metasiti:cookies'))}
        type="button"
      >
        Cookies
      </button>
    </li>
  )
}
