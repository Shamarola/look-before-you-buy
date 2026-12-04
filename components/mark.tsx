export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="10" fill="#1c1915" />
      <circle cx="16" cy="16" r="7.2" fill="#f4efe6" />
      <circle cx="16" cy="16" r="3" fill="#c2412d" />
    </svg>
  );
}
