import Link from "next/link";
import { CurrencySwitch } from "./currency";
import { Mark } from "./mark";

export function SiteHeader() {
  return (
    <header className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-4 sm:flex-row sm:items-center">
      <Link href="/" className="flex min-h-11 w-fit items-center gap-2.5 rounded-2xl">
        <Mark />
        <span>
          <span className="block text-base font-semibold tracking-tight">Spot the Sucker</span>
          <span className="block text-xs text-muted">Solana Token Checker</span>
        </span>
      </Link>
      <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
        <nav aria-label="Primary" className="flex items-center gap-1 text-sm">
          <Link href="/how-it-works" className="inline-flex min-h-11 items-center rounded-full px-3 text-ink hover:bg-white/10">
            How it works
          </Link>
          <Link href="/wallet" className="inline-flex min-h-11 items-center rounded-full px-3 font-medium text-ink hover:bg-white/10">
            Scan my wallet
          </Link>
        </nav>
        <CurrencySwitch />
      </div>
    </header>
  );
}
