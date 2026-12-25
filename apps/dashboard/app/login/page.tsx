import { sendLink } from './actions'

const ERRORS: Record<string, string> = {
  email: 'Enter your email.',
  link: 'That sign-in link has expired or was already used. Ask for a new one.',
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ sent?: string; error?: string }>
}) {
  const { sent, error } = await searchParams
  return (
    <main>
      <div className="card narrow">
        <h1>MetaSiti team</h1>
        {sent ? (
          <p className="muted">If that email is on the team, a sign-in link is on its way.</p>
        ) : (
          <form action={sendLink}>
            <p className="muted">We'll email you a sign-in link.</p>
            <div className="row">
              <input
                autoComplete="email"
                aria-label="Email"
                name="email"
                placeholder="you@metasiti.com"
                required
                type="email"
              />
              <button className="primary" type="submit">
                Send link
              </button>
            </div>
            {error && ERRORS[error] && <p className="error">{ERRORS[error]}</p>}
          </form>
        )}
      </div>
    </main>
  )
}
