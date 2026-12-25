'use client'

import { type FormEvent, useEffect, useRef, useState } from 'react'
import { z } from 'zod'
import { Arrow } from './arrow'
import { PRIVACY_URL, WAITLIST_ENDPOINT } from './links'

const ROLES = [
  'Architect',
  'Interior designer',
  'Developer or builder',
  'Homeowner',
  'Other',
] as const

const BAD_EMAIL = 'That email doesn’t look right. Check it and try again.'
const BAD_PHONE = 'That phone number doesn’t look right. Check it and try again.'

/** What the form sends. The endpoint should check the same again: this runs in the browser. */
const Entry = z.object({
  name: z.string().trim().min(1, 'Enter your name.').max(120, 'Use a shorter name.'),
  email: z.string().trim().pipe(z.email(BAD_EMAIL).max(254, BAD_EMAIL)),
  // Seven to fifteen digits is every number the international plan allows.
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9\s().-]{7,20}$/, BAD_PHONE)
    .refine((phone) => /^\d{7,15}$/.test(phone.replace(/\D/g, '')), BAD_PHONE),
  role: z.enum(ROLES).nullable(),
})

const TYPED = ['name', 'email', 'phone'] as const
type Typed = (typeof TYPED)[number]
type Errors = Partial<Record<Typed, string>>

type State = 'idle' | 'sending' | 'joined' | 'already' | 'failed'

function Problem({ errors, field }: { errors: Errors; field: Typed }) {
  if (!errors[field]) return null
  return (
    <span className="join__error" id={`join-${field}-error`}>
      {errors[field]}
    </span>
  )
}

export function WaitlistForm() {
  const [state, setState] = useState<State>('idle')
  const [errors, setErrors] = useState<Errors>({})
  const [email, setEmail] = useState('')
  const done = useRef<HTMLDivElement>(null)
  const listed = state === 'joined' || state === 'already'

  // The form is taller than what replaces it, so the answer is brought to the reader.
  useEffect(() => {
    if (listed) done.current?.focus()
  }, [listed])

  const flag = (field: Typed) => ({
    'aria-describedby': errors[field] ? `join-${field}-error` : undefined,
    'aria-invalid': Boolean(errors[field]),
  })

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    const entry = Entry.safeParse({ ...Object.fromEntries(fields), role: fields.get('role') })
    if (!entry.success) {
      const found: Errors = {}
      for (const issue of entry.error.issues) {
        const field = TYPED.find((name) => name === issue.path[0])
        if (field) found[field] ??= issue.message
      }
      setErrors(found)
      const first = TYPED.find((field) => found[field])
      if (first) form.querySelector<HTMLInputElement>(`[name="${first}"]`)?.focus()
      return
    }
    setEmail(entry.data.email)
    setState('sending')
    try {
      const answer = await fetch(WAITLIST_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(entry.data),
      })
      if (answer.ok) setState('joined')
      else if (answer.status === 409) setState('already')
      else if (answer.status === 400 || answer.status === 422) {
        setErrors({ email: BAD_EMAIL })
        setState('idle')
      } else setState('failed')
    } catch {
      setState('failed')
    }
  }

  if (listed) {
    return (
      <div className="join__card join__done" ref={done} role="status" tabIndex={-1}>
        <span aria-hidden="true" className="join__tick">
          <svg fill="none" height="26" viewBox="0 0 24 24" width="26">
            <path
              d="M5 12.5l4.5 4.5L19 7.5"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2.4"
            />
          </svg>
        </span>
        <h2>{state === 'joined' ? 'You’re on the list.' : 'You’re already on the list.'}</h2>
        <p className="lead">
          We’ll email <strong>{email}</strong> once when access opens.
        </p>
        <a className="button button--line" href="/">
          Back to the home page
          <Arrow on="white" />
        </a>
      </div>
    )
  }

  const sending = state === 'sending'
  return (
    // The schema checks the form, so its messages show instead of the browser's own.
    <form
      className="join__card"
      noValidate
      onInput={(event) => {
        const field = TYPED.find((name) => name === (event.target as HTMLInputElement).name)
        if (field && errors[field]) setErrors({ ...errors, [field]: undefined })
      }}
      onSubmit={send}
    >
      <label className="join__field">
        <span>Name</span>
        <input
          {...flag('name')}
          autoComplete="name"
          maxLength={120}
          name="name"
          required
          type="text"
        />
        <Problem errors={errors} field="name" />
      </label>
      <label className="join__field">
        <span>Email</span>
        <input
          {...flag('email')}
          autoComplete="email"
          inputMode="email"
          maxLength={254}
          name="email"
          required
          type="email"
        />
        <Problem errors={errors} field="email" />
      </label>
      <label className="join__field">
        <span>Phone number</span>
        <input
          {...flag('phone')}
          autoComplete="tel"
          inputMode="tel"
          maxLength={20}
          name="phone"
          required
          type="tel"
        />
        <Problem errors={errors} field="phone" />
      </label>
      <fieldset className="join__roles">
        <legend>What do you do?</legend>
        <div>
          {ROLES.map((role) => (
            <label key={role}>
              <input name="role" type="radio" value={role} />
              <span>{role}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <button className="button button--walnut" disabled={sending} type="submit">
        {sending ? 'Joining' : 'Join the waitlist'}
        <Arrow on="walnut" />
      </button>
      <p aria-live="polite" className="join__note" data-failed={state === 'failed'}>
        {state === 'failed' ? (
          'We couldn’t add you just now. Try again in a moment.'
        ) : (
          <>
            We’ll email you once when access opens.{' '}
            <a href={PRIVACY_URL}>How we use your details</a>
          </>
        )}
      </p>
    </form>
  )
}
