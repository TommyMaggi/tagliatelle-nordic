// AsItWas mark: a square record with a pencil pointing back and the line it wrote, plus a small green check.
// It means "go back and read what was written before", not "edit". Built on a 36 grid so it stays sharp at 16 px.
export function AsItWasMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="1.5" y="1.5" width="33" height="33" rx="3" fill="#FFFFFF" stroke="#09090B" strokeWidth="2.5" />
      {/* verified check, top right */}
      <rect x="23" y="5" width="8.5" height="8.5" rx="1" fill="#059669" />
      <path d="M25 9.4L26.7 11.1L29.6 7.6" stroke="#FFFFFF" strokeWidth="1.7" strokeLinecap="square" />
      {/* pencil pointing left */}
      <path d="M12 15.5H28V22.5H12L6.5 19L12 15.5Z" fill="#FFFFFF" stroke="#09090B" strokeWidth="2.2" strokeLinejoin="miter" />
      <path d="M6.5 19L9.3 17.3V20.7L6.5 19Z" fill="#09090B" />
      <line x1="12" y1="15.5" x2="12" y2="22.5" stroke="#09090B" strokeWidth="1.6" />
      {/* the line it writes, going back */}
      <path d="M8.5 28H28" stroke="#1D4ED8" strokeWidth="2.4" strokeLinecap="square" />
      <path d="M12 24.8L8.5 28L12 31.2" stroke="#1D4ED8" strokeWidth="2.4" strokeLinecap="square" />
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
