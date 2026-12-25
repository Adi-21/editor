/** The supplied lockup (mark and name). Never redrawn or recoloured: wiki/brand/metasiti-theme.md. */
export function Logo({ light = false }: { light?: boolean }) {
  return (
    <img
      alt="MetaSiti"
      className="logo"
      height={475}
      src={
        light
          ? '/brand/metasiti-logo-with-name-on-dark.svg'
          : '/brand/metasiti-logo-with-name-on-light.svg'
      }
      width={1758}
    />
  )
}
