/** The arrow in its circle, which takes the opposite colour to the button it is `on`. */
export function Arrow({ on, down = false }: { on: 'walnut' | 'white'; down?: boolean }) {
  return (
    <span aria-hidden="true" className="arrow" data-down={down} data-on-button={on}>
      <svg aria-hidden="true" fill="none" viewBox="0 0 13.9 13.9">
        <path
          d="M0.95 12.95L12.95 0.95M12.95 11.95V0.95H1.95"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.9"
        />
      </svg>
    </span>
  )
}
