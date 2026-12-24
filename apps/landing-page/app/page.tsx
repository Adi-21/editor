import { Arrow } from '@/components/arrow'
import { Film } from '@/components/film'
import { Logo } from '@/components/logo'
import { Smooth } from '@/components/smooth'
import { Tower } from '@/components/tower'

// Where "Join the waitlist" sends people. Until a form exists it scrolls to the last section.
const WAITLIST_URL = process.env.NEXT_PUBLIC_WAITLIST_URL ?? '#early-access'
const CONTACT_URL = process.env.NEXT_PUBLIC_CONTACT_URL ?? '#'
const PRIVACY_URL = process.env.NEXT_PUBLIC_PRIVACY_URL ?? '#'

export default function Page() {
  return (
    <>
      <Smooth />
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="nav">
        <div className="wrap">
          <nav aria-label="Main" className="nav__bar">
            <a aria-label="MetaSiti home" className="nav__logo" href="#top">
              <Logo />
            </a>
            <ul className="nav__links">
              <li>
                <a href="#draw">How it works</a>
              </li>
              <li>
                <a href="#editor">Editor</a>
              </li>
              <li>
                <a href="#what-you-get">What you get</a>
              </li>
            </ul>
            <a className="button button--nav" href={WAITLIST_URL}>
              Join the waitlist
              <Arrow on="iris" />
            </a>
          </nav>
        </div>
      </header>

      <main id="main">
        <Film waitlist={WAITLIST_URL} />

        <Tower />

        <div className="night">
          <section className="editor" id="editor">
            <div className="wrap">
              <div className="editor__head reveal">
                <div>
                  <p className="eyebrow">Inside the editor</p>
                  <h2>Will the sofa fit?</h2>
                </div>
                <p className="lead">
                  Place it by the window. Check the width, then walk past it before you decide.
                </p>
              </div>
              <img
                alt="The MetaSiti editor with Palm Grove open in 3D. A panel on the right shows the sofa at 2.35 m wide and 1.16 m deep."
                className="editor__shot"
                height={1266}
                loading="lazy"
                src="/img/editor.webp"
                width={2250}
              />
            </div>
          </section>

          <section className="get" id="what-you-get">
            <div className="wrap">
              <div className="reveal">
                <p className="eyebrow">What you get</p>
                <h2>Two ways to share the same home.</h2>
              </div>
              <div className="get__grid">
                <article className="get__item reveal">
                  <div className="get__card get__card--sheet">
                    <div className="sheet">
                      <img
                        alt="The Palm Grove floor plan laid out on a printed sheet."
                        height={1058}
                        loading="lazy"
                        src="/img/floor-plan.png"
                        width={1200}
                      />
                      <p className="sheet__foot">
                        <span>Palm Grove / Ground floor</span>
                        <span>1 : 50</span>
                      </p>
                    </div>
                  </div>
                  <h3>A measured sheet for site</h3>
                  <p className="lead">
                    Print on A4 or A3 at 1:50 or 1:100. Check the dimensions on site.
                  </p>
                </article>
                <article className="get__item reveal reveal--late">
                  <img
                    alt="The Palm Grove living room at eye level, with a lilac sofa, an oak coffee table and a floor lamp."
                    className="get__card"
                    height={766}
                    loading="lazy"
                    src="/img/living-room.png"
                    width={1256}
                  />
                  <h3>A view for your client</h3>
                  <p className="lead">
                    Send a view of the room so your client can see where the furniture goes.
                  </p>
                </article>
              </div>
            </div>
          </section>

          <section className="early" id="early-access">
            <div className="wrap reveal">
              <p className="eyebrow">Early access</p>
              <h2>
                Draw your first plan
                <br />
                with MetaSiti.
              </h2>
              <p className="lead">We’ll email you once when access opens.</p>
              <a className="button button--white" href={WAITLIST_URL}>
                Join the waitlist
                <Arrow on="white" />
              </a>
            </div>
            <img
              alt="Palm Grove in the evening with every lamp on."
              className="early__shot"
              height={960}
              loading="lazy"
              src="/img/evening.png"
              width={1220}
            />
          </section>
          <footer className="footer" role="contentinfo">
            <div className="wrap footer__wrap">
              <Logo light />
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
          </footer>
        </div>
      </main>
    </>
  )
}
