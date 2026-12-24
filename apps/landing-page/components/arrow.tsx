export function Arrow({ tone, down = false }: { tone: 'night' | 'white'; down?: boolean }) {
  return (
    <img
      alt=""
      className={down ? 'arrow arrow--down' : 'arrow'}
      height={13.9}
      src={`/img/arrow-${tone}.svg`}
      width={13.9}
    />
  )
}
