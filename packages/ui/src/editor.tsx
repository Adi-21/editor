'use client'

import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { Button, Chip, cx, Message, type View, ViewSwitch } from './controls'
import { Icon, type IconName } from './icons'
import { formatLength } from './units'

// ── Top bar ─────────────────────────────────────────────────────────────────

export function TopBar({
  logo,
  project,
  saved,
  view,
  onView,
  actions,
}: {
  /** The supplied small logo, e.g. <img src="/brand/metasiti-logo-small.svg" /> */
  logo: ReactNode
  project: string
  saved?: boolean
  view: View
  onView: (view: View) => void
  /** The one main button goes here, e.g. Share. */
  actions?: ReactNode
}) {
  return (
    <header className="ms-topbar">
      <div className="ms-topbar__project">
        {logo}
        <div>
          <strong>{project}</strong>
          {saved !== undefined && <span>{saved ? 'Saved' : 'Not saved yet'}</span>}
        </div>
      </div>
      <ViewSwitch onChange={onView} value={view} />
      <div className="ms-topbar__actions">{actions}</div>
    </header>
  )
}

// ── Tool rail: Select, Wall, Door, Window, Measure ──────────────────────────

export type Tool = 'select' | 'wall' | 'door' | 'window' | 'measure'

const TOOLS: { id: Tool; label: string; icon: IconName }[] = [
  { id: 'select', label: 'Select', icon: 'select' },
  { id: 'wall', label: 'Wall', icon: 'wall' },
  { id: 'door', label: 'Door', icon: 'door' },
  { id: 'window', label: 'Window', icon: 'window' },
  { id: 'measure', label: 'Measure', icon: 'measure' },
]

export function ToolRail({ value, onChange }: { value: Tool; onChange: (tool: Tool) => void }) {
  return (
    <nav aria-label="Tools" className="ms-rail">
      {TOOLS.map((tool) => (
        <button
          aria-pressed={value === tool.id}
          key={tool.id}
          onClick={() => onChange(tool.id)}
          type="button"
        >
          <Icon name={tool.icon} size={24} />
          <span>{tool.label}</span>
        </button>
      ))}
    </nav>
  )
}

// ── Object library ──────────────────────────────────────────────────────────

export type LibraryItem = {
  name: string
  kind: string
  width: number
  depth: number
  picture?: string
}

export function ObjectLibrary({
  items,
  kinds,
  onPlace,
}: {
  items: LibraryItem[]
  /** Filter chips, e.g. Sofa, Bed, Table, Storage, Lighting */
  kinds: string[]
  onPlace: (item: LibraryItem) => void
}) {
  const id = useId()
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<string[]>([])
  const shown = items.filter(
    (item) =>
      (picked.length === 0 || picked.includes(item.kind)) &&
      item.name.toLowerCase().includes(query.trim().toLowerCase()),
  )
  return (
    <section aria-labelledby={`${id}-title`} className="ms-library">
      <h2 id={`${id}-title`}>Objects</h2>
      <label className="ms-search">
        <Icon name="search" size={20} />
        <span className="ms-visually-hidden">Search objects</span>
        <input
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search objects"
          type="search"
          value={query}
        />
      </label>
      <div className="ms-chips">
        {kinds.map((kind) => (
          <Chip
            key={kind}
            onToggle={() =>
              setPicked((now) =>
                now.includes(kind) ? now.filter((k) => k !== kind) : [...now, kind],
              )
            }
            selected={picked.includes(kind)}
          >
            {kind}
          </Chip>
        ))}
      </div>
      {shown.length === 0 ? (
        <p className="ms-library__none">Nothing matches. Clear the search or the filters.</p>
      ) : (
        <ul>
          {shown.map((item) => (
            <li key={item.name}>
              <button onClick={() => onPlace(item)} type="button">
                <span className="ms-library__picture">
                  {item.picture && <img alt="" src={item.picture} />}
                </span>
                <strong>{item.name}</strong>
                <span>
                  {formatLength(item.width)} × {formatLength(item.depth)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

// ── Share dialog ────────────────────────────────────────────────────────────

export function ShareDialog({
  open,
  onClose,
  link,
  onPrint,
}: {
  open: boolean
  onClose: () => void
  /** The client view link. */
  link: string
  onPrint: (sheet: { paper: 'A4' | 'A3'; scale: '1:50' | '1:100' }) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [paper, setPaper] = useState<'A4' | 'A3'>('A4')
  const [scale, setScale] = useState<'1:50' | '1:100'>('1:50')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    if (open && !element.open) element.showModal()
    if (!open && element.open) element.close()
  }, [open])

  return (
    <dialog aria-labelledby="ms-share-title" className="ms-dialog" onClose={onClose} ref={dialog}>
      <div className="ms-dialog__head">
        <h2 id="ms-share-title">Share this home</h2>
        <button aria-label="Close" className="ms-icon-button" onClick={onClose} type="button">
          <Icon name="close" size={24} />
        </button>
      </div>

      <section className="ms-dialog__option">
        <h3>A measured sheet for site</h3>
        <p>Print on A4 or A3 at 1:50 or 1:100. Check the dimensions on site.</p>
        <div className="ms-chips">
          {(['A4', 'A3'] as const).map((size) => (
            <Chip key={size} onToggle={() => setPaper(size)} selected={paper === size}>
              {size}
            </Chip>
          ))}
          {(['1:50', '1:100'] as const).map((ratio) => (
            <Chip key={ratio} onToggle={() => setScale(ratio)} selected={scale === ratio}>
              {ratio}
            </Chip>
          ))}
        </div>
        <Button icon="share" onClick={() => onPrint({ paper, scale })}>
          Print the sheet
        </Button>
      </section>

      <section className="ms-dialog__option">
        <h3>A view for your client</h3>
        <p>Send a view of the room so your client can see where the furniture goes.</p>
        <div className="ms-copy">
          <input aria-label="Client view link" readOnly value={link} />
          <Button
            compact
            onClick={async () => {
              await navigator.clipboard?.writeText(link)
              setCopied(true)
            }}
            variant="quiet"
          >
            Copy link
          </Button>
        </div>
        {copied && <Message tone="saved">The link is copied.</Message>}
      </section>
    </dialog>
  )
}

// ── Version history ─────────────────────────────────────────────────────────

export type Version = { id: string; when: string; note: string; current?: boolean }

export function VersionHistory({
  versions,
  onRestore,
}: {
  versions: Version[]
  onRestore: (id: string) => void
}) {
  return (
    <section aria-labelledby="ms-history-title" className="ms-history">
      <h2 id="ms-history-title">
        <Icon name="history" size={24} />
        Versions
      </h2>
      <ol>
        {versions.map((version) => (
          <li className={cx(version.current && 'ms-history--current')} key={version.id}>
            <div>
              <strong>{version.note}</strong>
              <span>{version.when}</span>
            </div>
            {version.current ? (
              <span className="ms-history__now">Current</span>
            ) : (
              <Button compact onClick={() => onRestore(version.id)} variant="quiet">
                Restore
              </Button>
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}
