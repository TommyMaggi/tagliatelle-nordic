// AsItWas mark: the letters A and W drawn as one stroke; the W ends in a pencil tip, green when verified.
export function AsItWasMark({ size = 32, tipColor = "#059669" }: { size?: number; tipColor?: "#059669" | "#1D4ED8" }) {
  return (
    <svg height={size} width={(size * 160) / 128} viewBox="0 0 160 128" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path
        d="M12 114L43 24H61L83 88L95 52H109L120 88L135 42L142 48L149 45L127 114H112L102 82L91 114H76L66 84H38L28 114H12ZM42.5 70H61.5L52 41L42.5 70Z"
        fill="#09090B"
      />
      <path d="M137.5 34.5L154 14L151.5 38.5L143.5 41.5L137.5 34.5Z" fill={tipColor} />
    </svg>
  );
}

export function AsItWasLogo({ showWordmark = true, size = 32 }: { showWordmark?: boolean; size?: number }) {
  return (
    <span className="logo">
      <AsItWasMark size={size} />
      {showWordmark && (
        <span className="wordmark">
          <span className="name">
            AsIt<span className="accent">Was</span>
          </span>
          <span className="sub">See what the page used to say</span>
        </span>
      )}
    </span>
  );
}
