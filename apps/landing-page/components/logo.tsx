/** The mark and the name as two pictures, so the mark can fill the bar it sits in. */
export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="logo">
      <img alt="" className="logo__mark" height={64} src="/img/mark.svg" width={64} />
      <img
        alt="MetaSiti"
        className="logo__name"
        height={62}
        src={light ? '/img/wordmark-light.png' : '/img/wordmark.png'}
        width={291}
      />
    </span>
  )
}
