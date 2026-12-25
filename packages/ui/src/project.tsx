'use client'

import { type ReactNode, useId, useState } from 'react'
import { cx, Tag, type TagTone } from './controls'
import { Icon } from './icons'
import { formatArea, formatLength } from './units'

// ── Project card ────────────────────────────────────────────────────────────

export function ProjectCard({
  name,
  detail,
  area,
  picture,
  tags = [],
  href,
}: {
  name: string
  /** e.g. "2 bedrooms" */
  detail?: string
  area: number
  picture?: string
  /** Status, then stage. Two at most. */
  tags?: { label: string; tone: TagTone }[]
  href?: string
}) {
  const body = (
    <>
      <div className="ms-card__picture">{picture && <img alt="" src={picture} />}</div>
      <div className="ms-card__body">
        <h3>{name}</h3>
        <p>{[detail, formatArea(area)].filter(Boolean).join(', ')}</p>
        {tags.length > 0 && (
          <div className="ms-card__tags">
            {tags.slice(0, 2).map((tag) => (
              <Tag key={tag.label} tone={tag.tone}>
                {tag.label}
              </Tag>
            ))}
          </div>
        )}
      </div>
    </>
  )
  return href ? (
    <a className="ms-card ms-card--link" href={href}>
      {body}
    </a>
  ) : (
    <article className="ms-card">{body}</article>
  )
}

// ── Build stages: Site, Frame, Walls, Home ──────────────────────────────────

export const STAGES = [
  { name: 'Site', note: 'Slab poured, walls marked out' },
  { name: 'Frame', note: 'Columns and beams cast' },
  { name: 'Walls', note: 'Brickwork up, openings left' },
  { name: 'Home', note: 'Plastered, furnished and lit' },
] as const

/** Done is walnut, current is amber, next is the line colour. `current` is the index. */
export function BuildStages({ current }: { current: number }) {
  return (
    <ol aria-label="Build stages" className="ms-stages">
      {STAGES.map((stage, index) => {
        const state = index < current ? 'done' : index === current ? 'current' : 'next'
        return (
          <li
            aria-current={state === 'current' ? 'step' : undefined}
            data-state={state}
            key={stage.name}
          >
            <span aria-hidden="true" className="ms-stages__bar" />
            <strong>{stage.name}</strong>
            <span className="ms-stages__state">
              {state === 'done' ? 'Done' : state === 'current' ? 'Now' : 'Next'}
            </span>
            <span className="ms-stages__note">{stage.note}</span>
          </li>
        )
      })}
    </ol>
  )
}

// ── Room table ──────────────────────────────────────────────────────────────

export type Room = { name: string; length: number; width: number }

export function RoomTable({ rooms, caption }: { rooms: Room[]; caption: string }) {
  const total = rooms.reduce((sum, room) => sum + room.length * room.width, 0)
  return (
    <div className="ms-table">
      <table>
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Room</th>
            <th scope="col">Length</th>
            <th scope="col">Width</th>
            <th scope="col">Area</th>
          </tr>
        </thead>
        <tbody>
          {rooms.map((room) => (
            <tr key={room.name}>
              <th scope="row">{room.name}</th>
              <td>{formatLength(room.length)}</td>
              <td>{formatLength(room.width)}</td>
              <td>{formatArea(room.length * room.width)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th colSpan={3} scope="row">
              Rooms in total
            </th>
            <td>{formatArea(total)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  )
}

// ── Empty state ─────────────────────────────────────────────────────────────

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string
  children: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="ms-empty">
      <Icon name="plan" size={40} />
      <h3>{title}</h3>
      <p>{children}</p>
      {action}
    </div>
  )
}

// ── Upload ──────────────────────────────────────────────────────────────────

export function Upload({
  label,
  hint,
  accept,
  onFiles,
  disabled,
}: {
  label: string
  hint: string
  accept?: string
  onFiles: (files: File[]) => void
  disabled?: boolean
}) {
  const id = useId()
  const [over, setOver] = useState(false)
  return (
    <label
      className={cx('ms-upload', over && 'ms-upload--over', disabled && 'ms-upload--disabled')}
      htmlFor={id}
      onDragLeave={() => setOver(false)}
      onDragOver={(event) => {
        event.preventDefault()
        if (!disabled) setOver(true)
      }}
      onDrop={(event) => {
        event.preventDefault()
        setOver(false)
        if (!disabled) onFiles([...event.dataTransfer.files])
      }}
    >
      <Icon name="upload" size={32} />
      <strong>{label}</strong>
      <span>{hint}</span>
      <input
        accept={accept}
        className="ms-visually-hidden"
        disabled={disabled}
        id={id}
        onChange={(event) => onFiles([...(event.target.files ?? [])])}
        type="file"
      />
    </label>
  )
}

// ── Loading ─────────────────────────────────────────────────────────────────

/** Always says what is loading. With `progress` (0 to 1) it shows a bar, otherwise a pulse. */
export function Loading({ label, progress }: { label: string; progress?: number }) {
  return (
    <div className="ms-loading" role="status">
      {progress === undefined ? (
        <span aria-hidden="true" className="ms-loading__pulse" />
      ) : (
        <progress aria-label={label} max={1} value={progress} />
      )}
      <span>
        {label}
        {progress !== undefined && ` ${Math.round(progress * 100)}%`}
      </span>
    </div>
  )
}
