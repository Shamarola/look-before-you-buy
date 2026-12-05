import type { Metadata } from "next";
import { RECOGNIZED } from "@/lib/recognized";
import { POINTS, RULES } from "@/lib/scoring";

export const metadata: Metadata = {
  title: "How it works",
  description: "The plain-language rules behind a Spot the Sucker token check.",
};

export default function HowItWorksPage() {
  const known = Object.values(RECOGNIZED);
  return (
    <main className="mx-auto w-full max-w-3xl px-5 py-8">
      <p className="text-sm font-semibold tracking-wide text-spot uppercase">The rules</p>
      <h1 className="mt-2 font-serif text-4xl font-semibold tracking-tight sm:text-5xl">How a check works</h1>
      <p className="mt-4 text-lg leading-snug">
        Every verdict comes from a written checklist. Higher points mean more risk. We add the points, then pick a band.
        We never claim a coin is safe. We say what we could see.
      </p>
      <dl className="mt-6 grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl bg-okay-bg px-4 py-4 text-okay">
          <dt className="font-serif text-2xl font-semibold">Looks okay</dt>
          <dd className="mt-1 text-sm">0 to {POINTS.greenMax} points</dd>
        </div>
        <div className="rounded-2xl bg-care-bg px-4 py-4 text-care">
          <dt className="font-serif text-2xl font-semibold">Be careful</dt>
          <dd className="mt-1 text-sm">{POINTS.greenMax + 1} to {POINTS.yellowMax} points</dd>
        </div>
        <div className="rounded-2xl bg-risk-bg px-4 py-4 text-risk">
          <dt className="font-serif text-2xl font-semibold">High risk</dt>
          <dd className="mt-1 text-sm">{POINTS.yellowMax + 1} points or more</dd>
        </div>
      </dl>

      <h2 className="mt-10 font-serif text-3xl font-semibold">What adds points</h2>
      <ul className="mt-4 flex flex-col gap-3">
        {RULES.map((rule) => (
          <li key={rule.title} className="rounded-2xl border border-line bg-card px-4 py-4">
            <p className="font-medium">{rule.title}</p>
            <p className="mt-1 text-sm text-muted">{rule.plain}</p>
            <p className="mt-2 text-sm font-medium">{rule.points}</p>
          </li>
        ))}
      </ul>

      <h2 className="mt-10 font-serif text-3xl font-semibold">Widely used tokens</h2>
      <p className="mt-3 text-muted">
        A short public list changes the wording when a known issuer can mint or freeze. Those powers are still shown.
        Liquidity, age, price, and holder checks still run. The list is not a blessing.
      </p>
      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
        {known.map((token) => (
          <li key={token.symbol} className="rounded-2xl border border-line bg-card px-4 py-3">
            <p className="font-medium">
              {token.name} <span className="text-muted">{token.symbol}</span>
            </p>
            <p className="mt-1 text-sm text-muted">{token.note}</p>
          </li>
        ))}
      </ul>

      <h2 className="mt-10 font-serif text-3xl font-semibold">Where the facts come from</h2>
      <p className="mt-3 text-muted">
        Minting, freezing, extra token rules, supply, and the biggest holding accounts are read from Solana. Price,
        liquidity, volume, pool age, the chart, and top pools come from the CoinGecko API. If one source is missing,
        the verdict says so and does not pretend the missing part was fine.
      </p>
      <p className="mt-4 text-sm text-muted">
        Not financial advice. People can lose money on a coin that looks okay, and a coin can look scary and still be
        legitimate.
      </p>
    </main>
  );
}
