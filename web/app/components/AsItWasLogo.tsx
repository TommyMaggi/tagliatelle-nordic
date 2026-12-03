// AsItWas mark: a pencil whose point is an arrow turning back.
// It does not mean "edit": it means "go back and read what was written before".
export function AsItWasMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="1.5" y="1.5" width="33" height="33" rx="8" fill="#FFFFFF" stroke="#09090B" strokeWidth="2.5" />
      {/* the back arrow the pencil writes along */}
      <path d="M27 10.5H11.5" stroke="#1D4ED8" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M15 7L11.5 10.5L15 14" stroke="#1D4ED8" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      {/* pencil, point to the left */}
      <path d="M14 18.5H27.5V25.5H14L8.5 22L14 18.5Z" fill="#FFFFFF" stroke="#09090B" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M8.5 22L11.2 20.3V23.7L8.5 22Z" fill="#09090B" />
      <line x1="14" y1="18.5" x2="14" y2="25.5" stroke="#09090B" strokeWidth="1.6" />
      {/* eraser end: the verified green */}
      <rect x="27.5" y="18.5" width="2.6" height="7" fill="#059669" />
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
          <span className="sub">Tamper-evident web records</span>
        </span>
      )}
    </span>
  );
}
