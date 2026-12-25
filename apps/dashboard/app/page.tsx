import { createClient } from '@/lib/supabase'
import { isTeamMember, PAGE_SIZE, queryWaitlist } from '@/lib/waitlist'

const dateFormat = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Kolkata',
})

export default async function WaitlistPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>
}) {
  const { q = '' } = await searchParams
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const header = (
    <div className="row spread">
      <h1>Waitlist</h1>
      <form action="/auth/signout" className="row" method="post">
        <span className="muted">{user?.email}</span>
        <button type="submit">Sign out</button>
      </form>
    </div>
  )

  if (!(await isTeamMember(supabase))) {
    return (
      <main>
        {header}
        <div className="card">
          <p>
            This account isn't on the team list. Ask an admin to add your email to{' '}
            <code>team_members</code>.
          </p>
        </div>
      </main>
    )
  }

  const { data: entries, count, error } = await queryWaitlist(supabase, q)
  const exportHref = q ? `/waitlist.csv?q=${encodeURIComponent(q)}` : '/waitlist.csv'

  return (
    <main>
      {header}
      <div className="card">
        <div className="row spread">
          <form className="row" style={{ flex: 1 }}>
            <input
              aria-label="Search"
              defaultValue={q}
              name="q"
              placeholder="Search name, email or phone"
              type="search"
            />
            <button type="submit">Search</button>
          </form>
          <a className="button" href={exportHref}>
            Export CSV
          </a>
        </div>
        {error ? (
          <p className="error">Couldn't load the waitlist: {error.message}</p>
        ) : (
          <>
            <p className="muted">
              {count ?? 0} {q ? 'matching' : 'people'}
              {(count ?? 0) > PAGE_SIZE && ` · showing the newest ${PAGE_SIZE}; export for all`}
            </p>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Joined</th>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Phone</th>
                    <th>Role</th>
                  </tr>
                </thead>
                <tbody>
                  {entries?.map((entry) => (
                    <tr key={entry.id}>
                      <td className="muted">{dateFormat.format(new Date(entry.created_at))}</td>
                      <td>{entry.name}</td>
                      <td>
                        <a href={`mailto:${entry.email}`}>{entry.email}</a>
                      </td>
                      <td>{entry.phone}</td>
                      <td>{entry.role ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </main>
  )
}
