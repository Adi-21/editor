import type { Metadata } from 'next'
import { Footer } from '@/components/footer'
import { Logo } from '@/components/logo'
import { WaitlistForm } from '@/components/waitlist-form'

export const metadata: Metadata = {
  title: 'Join the waitlist. MetaSiti',
  description: 'Leave your email and we’ll tell you once when MetaSiti opens.',
  alternates: { canonical: '/waitlist' },
  openGraph: { url: '/waitlist', title: 'Join the waitlist. MetaSiti' },
}

export default function Waitlist() {
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="nav">
        <div className="wrap">
          <nav aria-label="Main" className="nav__bar">
            <a aria-label="MetaSiti home" className="nav__logo" href="/">
              <Logo />
            </a>
            <a className="nav__back" href="/">
              Back to home
            </a>
          </nav>
        </div>
      </header>

      <main className="join" id="main">
        <div className="wrap join__wrap">
          <div className="join__words">
            <p className="eyebrow">Early access</p>
            <h1>
              Join the
              <br />
              waitlist.
            </h1>
            <p className="lead">
              Draw to scale in your browser, then walk the home in 3D with your client. Be first in
              when we open.
            </p>
            <img
              alt="A two bedroom home in 3D, seen from above with the roof off."
              className="join__shot"
              height={1437}
              src="/img/hero-palm-grove.png"
              width={1680}
            />
          </div>
          <WaitlistForm />
        </div>
      </main>

      <div className="night night--foot">
        <Footer />
      </div>
    </>
  )
}
