export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="10" fill="#1c1915" />
      <circle cx="13.2" cy="13.2" r="6.4" fill="none" stroke="#f6f1e7" strokeWidth="2.1" />
      <path d="M18 18.1 L24.2 24.3" stroke="#f6f1e7" strokeWidth="2.3" strokeLinecap="round" />
      <path
        d="M13.2 8.6c-2.1 2.2-3.4 3.6-3.4 5.2a2 2 0 0 0 3.4 1.4 2 2 0 0 0 3.4-1.4c0-1.6-1.3-3-3.4-5.2z"
        fill="#e25b45"
      />
      <path d="M12.4 15.2h1.6v2.2h-1.6z" fill="#e25b45" />
    </svg>
  );
}
