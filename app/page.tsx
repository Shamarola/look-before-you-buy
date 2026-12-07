import Link from "next/link";
import { CheckForm } from "@/components/check-form";
import { RecentChecks } from "@/components/recent-checks";
import { SAMPLE_TOKENS } from "@/lib/examples";

export default function HomePage() {
  return (
    <main>
      <div className="mx-auto grid w-full max-w-5xl items-center gap-10 px-5 pt-4 pb-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(280px,0.85fr)] lg:pt-8">
        <div>
          <h1 className="text-5xl leading-[0.95] font-semibold tracking-tight sm:text-6xl">
            Spot the Sucker.
            <span className="gradient-text mt-2 block">Don&apos;t be the sucker.</span>
          </h1>
          <p className="mt-4 max-w-xl text-lg text-muted">Check any Solana token before you buy.</p>
          <CheckForm autoFocus />
          <section className="mt-6" aria-labelledby="samples-heading">
            <h2 id="samples-heading" className="text-sm font-semibold tracking-wide text-spot uppercase">
              Try a known token
            </h2>
            <p className="mt-1 text-sm text-muted">One tap opens a real check. No address to paste.</p>
            <ul className="mt-3 grid grid-cols-2 gap-2">
              {SAMPLE_TOKENS.map((token) => (
                <li key={token.mint}>
                  <Link
                    href={`/check/${token.mint}`}
                    className="lift flex min-h-16 flex-col justify-center rounded-2xl border border-white/15 bg-white/10 px-3 py-2 hover:border-spot"
                  >
                    <span className="text-base font-semibold tracking-tight">{token.symbol}</span>
                    <span className="truncate text-sm text-muted">{token.name}</span>
                    <span className="sr-only">. {token.blurb}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link
              href="/example/risky"
              className="lift mt-2 flex min-h-16 items-center justify-between gap-3 rounded-2xl border border-risk/40 bg-risk-bg px-4 py-3"
            >
              <span className="min-w-0">
                <span className="block font-semibold text-risk">High-risk example</span>
                <span className="block text-sm text-risk">A made-up coin, so you can see a red result</span>
              </span>
              <span aria-hidden="true" className="text-lg text-risk">
                →
              </span>
            </Link>
          </section>
        </div>

        <aside className="lift rounded-3xl border border-white/15 bg-white/10 p-5 shadow-[0_20px_60px_rgb(8_4_24/0.35)] backdrop-blur-xl" aria-label="Sample result">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium tracking-wide text-muted uppercase">Preview</p>
              <p className="mt-1 text-xl font-semibold">
                A token <span className="text-spot">$COIN</span>
              </p>
            </div>
            <span className="rounded-full bg-okay-bg px-3 py-1 text-sm font-semibold text-okay shadow-[0_0_18px_rgb(80_200_140/0.35)]">
              Looks okay
            </span>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-muted">Nothing major jumped out. Still not a guarantee.</p>
          <dl className="mt-4 grid grid-cols-3 gap-2 text-xs">
            {[
              ["Liquidity", "Deep"],
              ["Holders", "Spread out"],
              ["Top holder", "Small"],
            ].map(([label, value]) => (
              <div key={label} className="min-w-0 rounded-xl border border-white/10 bg-white/5 px-2 py-2">
                <dt className="text-muted">{label}</dt>
                <dd className="mt-1 leading-snug font-semibold break-words">{value}</dd>
              </div>
            ))}
          </dl>
        </aside>
      </div>

      <div className="mx-auto w-full max-w-5xl px-5">
        <RecentChecks />
      </div>

      <figure className="mx-auto mt-2 max-w-5xl px-5">
        <blockquote className="max-w-3xl text-lg leading-snug text-muted">
          “If you can&apos;t spot the sucker in your first half hour at the table, you are the sucker.”
        </blockquote>
        <figcaption className="mt-2 text-sm text-spot">— Rounders</figcaption>
      </figure>

      <section className="mx-auto mt-2 w-full max-w-5xl px-5" aria-label="How it works">
        <h2 className="font-serif text-3xl font-semibold tracking-tight">How a check works</h2>
        <ol className="mt-4 grid gap-3 sm:grid-cols-3">
          <li className="lift rounded-2xl border border-white/15 bg-white/10 px-4 py-4 backdrop-blur">
            <StepIcon kind="paste" />
            <p className="mt-3 font-medium">1. Paste</p>
            <p className="mt-1 text-sm text-muted">Drop in an address, or a link from a trading site.</p>
          </li>
          <li className="lift rounded-2xl border border-white/15 bg-white/10 px-4 py-4 backdrop-blur">
            <StepIcon kind="look" />
            <p className="mt-3 font-medium">2. We look</p>
            <p className="mt-1 text-sm text-muted">The blockchain and CoinGecko, read in plain words.</p>
          </li>
          <li className="lift rounded-2xl border border-white/15 bg-white/10 px-4 py-4 backdrop-blur">
            <StepIcon kind="answer" />
            <p className="mt-3 font-medium">3. You get an answer</p>
            <p className="mt-1 text-sm text-muted">Looks okay, be careful, or high risk.</p>
          </li>
        </ol>
        <p className="mt-4 text-sm">
          <Link href="/how-it-works" className="inline-flex min-h-11 items-center font-medium underline decoration-line underline-offset-4">
            Read the full rules
          </Link>
        </p>
      </section>
    </main>
  );
}

function StepIcon({ kind }: { kind: "paste" | "look" | "answer" }) {
  const common = { width: 28, height: 28, viewBox: "0 0 28 28", fill: "none", "aria-hidden": true as const };
  if (kind === "paste") {
    return (
      <svg {...common}>
        <rect x="6" y="5" width="14" height="18" rx="2" stroke="#f4f0ff" strokeWidth="1.8" />
        <path d="M10 5.5h6a1 1 0 0 1 1 1V8H9V6.5a1 1 0 0 1 1-1z" stroke="#f4f0ff" strokeWidth="1.6" />
        <path d="M10 13h6M10 17h4" stroke="#c4b5fd" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === "look") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="6" stroke="#f4f0ff" strokeWidth="1.8" />
        <path d="M16.5 16.5 L22 22" stroke="#f4f0ff" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="12" cy="12" r="2" fill="#c4b5fd" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <circle cx="8" cy="14" r="3.2" fill="#0e6b3c" />
      <circle cx="14" cy="14" r="3.2" fill="#8a5a00" />
      <circle cx="20" cy="14" r="3.2" fill="#9f2d22" />
    </svg>
  );
}
