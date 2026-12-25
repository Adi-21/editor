import type { Metadata } from 'next'
import { Footer } from '@/components/footer'
import { CONTACT_EMAIL } from '@/components/links'
import { Logo } from '@/components/logo'

export const metadata: Metadata = {
  title: 'Privacy. MetaSiti',
  description:
    'What MetaSiti collects when you join the waitlist, why, where it is kept and how to have it deleted.',
  alternates: { canonical: '/privacy' },
  openGraph: { url: '/privacy', title: 'Privacy. MetaSiti' },
}

// Every statement here matches what the site does today: the waitlist form
// (components/waitlist-form.tsx), the waitlist function and table
// (supabase/functions/waitlist, supabase/migrations/20261225090000_waitlist.sql)
// and the analytics in components/analytics.tsx. Change this page when those change.

export default function Privacy() {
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

      <main className="legal" id="main">
        <div className="wrap legal__wrap">
          <p className="eyebrow">Privacy</p>
          <h1>How we look after your details.</h1>
          <p className="lead">
            This page explains what we collect on metasiti.com, why, where it is kept and how to
            have it deleted. Last updated 26 December 2026.
          </p>

          <section>
            <h2>What we collect</h2>
            <p>When you join the waitlist, we keep what you type into the form:</p>
            <ul>
              <li>your name</li>
              <li>your email address</li>
              <li>your phone number</li>
              <li>what you do, if you pick one (architect, interior designer and so on)</li>
              <li>the date and time you joined</li>
            </ul>
            <p>
              To stop the form being filled in again and again by a program, we also keep a
              scrambled code made from your internet address for one day. It cannot be turned back
              into the address, and we delete it after a day.
            </p>
          </section>

          <section>
            <h2>Why we collect it</h2>
            <p>
              We use your details to tell you when MetaSiti opens and to reply if you write to us.
              We do not sell your details, and we do not share them for anyone else to market to
              you.
            </p>
          </section>

          <section>
            <h2>Where it is kept</h2>
            <p>
              Waitlist details are stored in a database run for us by Supabase, in Mumbai, India.
              The website is served by Cloudflare. Only the MetaSiti team can read the waitlist,
              after signing in.
            </p>
          </section>

          <section>
            <h2>Visits to the site</h2>
            <p>
              We count visits with Cloudflare Web Analytics. It sets no cookies and does not follow
              you to other sites. It tells us things like which pages are read and which country a
              visit comes from.
            </p>
            <p>
              If you choose to allow it, we also use Google Analytics. It sets cookies to tell
              visits apart and sends the visit to Google. Google Analytics stays off until you allow
              it, and you can change your choice at any time from the Cookies link at the foot of
              every page.
            </p>
          </section>

          <section>
            <h2>How long we keep it</h2>
            <p>
              We keep your waitlist details until MetaSiti opens and we have written to you, or
              until you ask us to delete them, whichever comes first.
            </p>
          </section>

          <section>
            <h2>Your choices</h2>
            <p>
              You can ask to see the details we hold about you, to correct them or to delete them.
              Write to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> from the address you
              joined with, and we will reply.
            </p>
          </section>

          <section>
            <h2>Changes</h2>
            <p>
              If we change what we collect or how we use it, we will update this page and the date
              at the top.
            </p>
          </section>
        </div>
      </main>

      <Footer />
    </>
  )
}
