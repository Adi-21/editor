'use client'

import { type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, useId } from 'react'
import { Icon, type IconName } from './icons'

export const cx = (...names: (string | false | null | undefined)[]) =>
  names.filter(Boolean).join(' ')

// ── Buttons ─────────────────────────────────────────────────────────────────

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** `main` is walnut: one in view at a time. `quiet` is ply. `delete` is brick. */
  variant?: 'main' | 'quiet' | 'delete'
  compact?: boolean
  icon?: IconName
}

export function Button({
  variant = 'main',
  compact,
  icon,
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      className={cx(
        'ms-button',
        `ms-button--${variant}`,
        compact && 'ms-button--compact',
        className,
      )}
      type="button"
      {...props}
    >
      {icon && <Icon name={icon} size={20} />}
      {children}
    </button>
  )
}

// ── Tags: read-only labels ──────────────────────────────────────────────────

export type TagTone = 'live' | 'neutral' | 'blueprint' | 'leaf' | 'brick' | 'outline'

/** One to three words, sentence case. At most two per card: status, then stage. */
export function Tag({ tone = 'neutral', children }: { tone?: TagTone; children: ReactNode }) {
  return (
    <span className={cx('ms-tag', `ms-tag--${tone}`)}>
      {tone === 'live' && <span aria-hidden="true" className="ms-tag__dot" />}
      {children}
    </span>
  )
}

// ── Filter chips ────────────────────────────────────────────────────────────

export function Chip({
  selected,
  onToggle,
  children,
  disabled,
}: {
  selected: boolean
  onToggle: () => void
  children: ReactNode
  disabled?: boolean
}) {
  return (
    <button
      aria-pressed={selected}
      className="ms-chip"
      disabled={disabled}
      onClick={onToggle}
      type="button"
    >
      {children}
    </button>
  )
}

// ── View switch: Plan / 3D / Walk ───────────────────────────────────────────

export type View = 'plan' | '3d' | 'walk'

const VIEWS: { id: View; label: string; icon: IconName }[] = [
  { id: 'plan', label: 'Plan', icon: 'plan' },
  { id: '3d', label: '3D', icon: 'cube' },
  { id: 'walk', label: 'Walk', icon: 'walk' },
]

export function ViewSwitch({
  value,
  onChange,
  labels,
}: {
  value: View
  onChange: (view: View) => void
  /** Translated labels, e.g. for Hindi or Arabic. */
  labels?: Partial<Record<View, string>>
}) {
  return (
    <div aria-label="View" className="ms-switch" role="group">
      {VIEWS.map((view) => (
        <button
          aria-pressed={value === view.id}
          key={view.id}
          onClick={() => onChange(view.id)}
          type="button"
        >
          <Icon name={view.icon} size={20} />
          {labels?.[view.id] ?? view.label}
        </button>
      ))}
    </div>
  )
}

// ── Dimension field ─────────────────────────────────────────────────────────

export function DimensionField({
  label,
  unit = 'm',
  error,
  hint,
  ...input
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string
  unit?: string
  error?: string
  hint?: string
}) {
  const id = useId()
  const help = error ?? hint
  return (
    <div className={cx('ms-field', error && 'ms-field--error')}>
      <label htmlFor={id}>{label}</label>
      <div className="ms-field__box">
        <input
          aria-describedby={help ? `${id}-help` : undefined}
          aria-invalid={error ? true : undefined}
          id={id}
          inputMode="decimal"
          {...input}
        />
        <span aria-hidden="true">{unit}</span>
      </div>
      {help && (
        <p className="ms-field__help" id={`${id}-help`}>
          {help}
        </p>
      )}
    </div>
  )
}

// ── Slider and toggle ───────────────────────────────────────────────────────

export function Slider({
  label,
  value,
  onChange,
  min,
  max,
  step = 0.01,
  format = String,
  disabled,
}: {
  label: string
  value: number
  onChange: (value: number) => void
  min: number
  max: number
  step?: number
  format?: (value: number) => string
  disabled?: boolean
}) {
  const id = useId()
  return (
    <div
      className="ms-slider"
      style={{ '--ms-fill': `${((value - min) / (max - min)) * 100}%` } as never}
    >
      <div className="ms-slider__top">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id}>{format(value)}</output>
      </div>
      <input
        aria-valuetext={format(value)}
        disabled={disabled}
        id={id}
        max={max}
        min={min}
        onChange={(event) => onChange(Number(event.target.value))}
        step={step}
        type="range"
        value={value}
      />
    </div>
  )
}

/** Leaf when on, with the state in words beside it. */
export function Toggle({
  label,
  on,
  onChange,
  disabled,
}: {
  label: string
  on: boolean
  onChange: (on: boolean) => void
  disabled?: boolean
}) {
  return (
    <button
      aria-pressed={on}
      className="ms-toggle"
      disabled={disabled}
      onClick={() => onChange(!on)}
      type="button"
    >
      <span>{label}</span>
      <span aria-hidden="true" className="ms-toggle__track">
        <span />
      </span>
      <span className="ms-toggle__state">{on ? 'On' : 'Off'}</span>
    </button>
  )
}

// ── Finish swatches ─────────────────────────────────────────────────────────

export function Swatch({
  name,
  colour,
  selected,
  onSelect,
  disabled,
}: {
  name: string
  colour: string
  selected: boolean
  onSelect: () => void
  disabled?: boolean
}) {
  return (
    <button
      aria-label={name}
      aria-pressed={selected}
      className="ms-swatch"
      disabled={disabled}
      onClick={onSelect}
      style={{ background: colour }}
      title={name}
      type="button"
    />
  )
}

// ── Messages ────────────────────────────────────────────────────────────────

const MESSAGE: Record<'saved' | 'warning' | 'error', { icon: IconName; word: string }> = {
  saved: { icon: 'check', word: 'Saved' },
  warning: { icon: 'warning', word: 'Check' },
  error: { icon: 'warning', word: 'Not saved' },
}

/** Leaf for saved, amber for warning, brick for error. The word says it too, never colour alone. */
export function Message({
  tone,
  children,
}: {
  tone: 'saved' | 'warning' | 'error'
  children: ReactNode
}) {
  return (
    <div
      className={cx('ms-message', `ms-message--${tone}`)}
      role={tone === 'error' ? 'alert' : 'status'}
    >
      <Icon name={MESSAGE[tone].icon} size={20} />
      <p>
        <strong>{MESSAGE[tone].word}.</strong> {children}
      </p>
    </div>
  )
}
