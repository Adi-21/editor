/** The three ways to see the same home: -1 is its plan, 0 the finished house, 1 inside it. */
export type Mode = -1 | 0 | 1

const WAYS: { mode: Mode; name: string; icon: string }[] = [
  { mode: -1, name: 'Plan', icon: 'M3.5 3.5h17v17h-17zM3.5 13h6M12.5 13h8M12.5 3.5V9M12.5 13v7.5' },
  { mode: 0, name: '3D', icon: 'M12 2.8l8 4.6v9.2l-8 4.6-8-4.6V7.4zM4 7.4l8 4.6 8-4.6M12 12v9.2' },
  {
    mode: 1,
    name: 'Walk',
    icon: 'M13 5.2a1.7 1.7 0 1 0 0-3.4 1.7 1.7 0 0 0 0 3.4zM8.2 21.5l2.6-6 .8-6.8-3.6 2v3M11.6 8.7l2.6 3 3.3 1M10.8 15l3.4 2.2 1.3 4.3',
  },
]

export function HeroDock({ mode, onMode }: { mode: Mode; onMode: (mode: Mode) => void }) {
  return (
    <div aria-label="See the home as" className="dock" data-mode={mode} role="group">
      <i aria-hidden="true" />
      {WAYS.map((way) => (
        <button
          aria-pressed={mode === way.mode}
          key={way.mode}
          onClick={() => onMode(way.mode)}
          type="button"
        >
          <svg aria-hidden="true" height="20" viewBox="0 0 24 24" width="20">
            <path
              d={way.icon}
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.7"
            />
          </svg>
          {way.name}
        </button>
      ))}
    </div>
  )
}
