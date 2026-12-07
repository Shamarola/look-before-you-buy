export function Mark({ size = 28 }: { size?: number }) {
  const id = `sts-mark-${size}`;
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="4" y1="2" x2="28" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#efe8ff" />
          <stop offset="0.55" stopColor="#c4b5fd" />
          <stop offset="1" stopColor="#7c5cff" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="10" fill="#2a1848" />
      <circle cx="13.2" cy="13.2" r="6.4" fill="none" stroke={`url(#${id})`} strokeWidth="2.1" />
      <path d="M18 18.1 L24.2 24.3" stroke={`url(#${id})`} strokeWidth="2.3" strokeLinecap="round" />
      <path
        d="M13.2 8.6c-2.1 2.2-3.4 3.6-3.4 5.2a2 2 0 0 0 3.4 1.4 2 2 0 0 0 3.4-1.4c0-1.6-1.3-3-3.4-5.2z"
        fill="#c4b5fd"
      />
      <path d="M12.4 15.2h1.6v2.2h-1.6z" fill="#c4b5fd" />
    </svg>
  );
}
