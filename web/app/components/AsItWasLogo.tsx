// AsItWas mark: a page split in two, the past (blue arrow back) and today (green dot, verified).
export function AsItWasLogo({ showWordmark = true, size = 32 }: { showWordmark?: boolean; size?: number }) {
  return (
    <span className="logo">
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect x="1.5" y="1.5" width="33" height="33" rx="8" fill="#FFFFFF" stroke="#09090B" strokeWidth="2.5" />
        <path d="M2.75 9.5C2.75 5.77208 5.77208 2.75 9.5 2.75H18V33.25H9.5C5.77208 33.25 2.75 30.2279 2.75 26.5V9.5Z" fill="#EFF6FF" />
        <line x1="18" y1="2.75" x2="18" y2="33.25" stroke="#09090B" strokeWidth="2.2" />
        <path d="M12.5 13.5L8.25 18L12.5 22.5" stroke="#1D4ED8" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="26" cy="18" r="3.5" fill="#059669" />
      </svg>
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
