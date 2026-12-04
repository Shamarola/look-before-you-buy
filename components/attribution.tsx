export function Attribution({ className = "" }: { className?: string }) {
  return (
    <a
      href="https://www.coingecko.com/"
      className={`inline-flex items-center gap-2 text-sm text-muted underline decoration-line underline-offset-4 hover:text-ink ${className}`}
      rel="noreferrer"
    >
      <CoinGeckoMark />
      <span>Data provided by CoinGecko</span>
    </a>
  );
}

function CoinGeckoMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <circle cx="9" cy="9" r="9" fill="#8dc647" />
      <circle cx="9" cy="9" r="4.2" fill="#fffdf8" />
      <circle cx="10.4" cy="8.1" r="1.15" fill="#1c1915" />
    </svg>
  );
}
