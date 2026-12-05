import { Attribution } from "./attribution";

export function SiteFooter() {
  return (
    <footer className="mx-auto mt-16 w-full max-w-5xl border-t border-white/10 px-5 pt-8 pb-10 text-sm text-muted">
      <p>
        Not financial advice. This is a checklist, not a promise. A coin can pass every check and still lose value, and
        a careful coin can still look scary.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
        <Attribution />
        <p>Built for CoinGecko&apos;s Long Tail hackathon.</p>
      </div>
    </footer>
  );
}
