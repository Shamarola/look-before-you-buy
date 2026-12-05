import Link from "next/link";
import { CheckForm } from "@/components/check-form";
import { Mark } from "@/components/mark";
import { RecentChecks } from "@/components/recent-checks";
import { SAMPLE_TOKENS } from "@/lib/examples";

const ANSWERS = [
  { label: "Looks okay", text: "Nothing major jumped out. Still not a guarantee.", tone: "bg-okay-bg text-okay" },
  { label: "Be careful", text: "At least one thing can cost you money.", tone: "bg-care-bg text-care" },
  { label: "High risk", text: "Several signs people often lose money on.", tone: "bg-risk-bg text-risk" },
];

export default function HomePage() {
  return (
    <main>
      <div className="mx-auto grid w-full max-w-5xl gap-10 px-5 pt-6 pb-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(260px,0.75fr)] lg:items-start lg:pt-10">
        <div>
          <div className="flex items-center gap-4">
            <Mark size={64} />
            <p className="text-sm font-semibold tracking-wide text-spot uppercase">A Solana check for normal people</p>
          </div>
          <h1 className="mt-4 font-serif text-5xl leading-[0.95] font-semibold tracking-tight sm:text-6xl">Spot the Sucker</h1>
          <p className="mt-4 max-w-xl font-serif text-2xl leading-snug sm:text-3xl">Paste a coin. Get a straight answer.</p>
          <p className="mt-2 max-w-xl text-lg text-muted">Check any Solana token before you buy.</p>
          <CheckForm autoFocus />
          <div className="mt-5">
            <h2 className="text-sm font-medium text-muted">Try one</h2>
            <ul className="mt-2 flex flex-wrap gap-2">
              {SAMPLE_TOKENS.map((token) => (
                <li key={token.mint}>
                  <Link
                    href={`/check/${token.mint}`}
                    className="inline-flex min-h-11 items-center rounded-full border border-line bg-card px-4 text-sm font-semibold hover:border-ink"
                  >
                    {token.symbol}
                    <span className="sr-only">, {token.blurb}</span>
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  href="/example/risky"
                  className="inline-flex min-h-11 items-center rounded-full border border-risk/30 bg-risk-bg px-4 text-sm font-semibold text-risk hover:border-risk"
                >
                  High-risk example
                </Link>
              </li>
            </ul>
          </div>
          <RecentChecks />
        </div>

        <aside className="rounded-[28px] border border-line bg-card p-5 lg:mt-16" aria-label="The three answers">
          <h2 className="font-serif text-2xl font-semibold tracking-tight">You get one clear answer</h2>
          <ul className="mt-4 flex flex-col gap-3">
            {ANSWERS.map((answer) => (
              <li key={answer.label} className={`rounded-2xl px-4 py-3 ${answer.tone}`}>
                <p className="font-serif text-2xl leading-none font-semibold">{answer.label}</p>
                <p className="mt-1 text-sm">{answer.text}</p>
              </li>
            ))}
          </ul>
        </aside>

        <figure className="max-w-3xl lg:col-span-2">
          <blockquote className="font-serif text-2xl leading-snug font-medium tracking-tight text-ink/90 sm:text-3xl">
            “If you can&apos;t spot the sucker in your first half hour at the table, you are the sucker.”
          </blockquote>
          <figcaption className="mt-2 text-sm text-muted">— Rounders</figcaption>
        </figure>
      </div>

      <section className="mx-auto mt-2 w-full max-w-5xl px-5" aria-label="How it works">
        <h2 className="font-serif text-3xl font-semibold tracking-tight">How a check works</h2>
        <ol className="mt-4 grid gap-3 sm:grid-cols-3">
          <li className="rounded-2xl border border-line bg-card px-4 py-4">
            <StepIcon kind="paste" />
            <p className="mt-3 font-medium">1. Paste</p>
            <p className="mt-1 text-sm text-muted">Drop in an address, or a link from a trading site.</p>
          </li>
          <li className="rounded-2xl border border-line bg-card px-4 py-4">
            <StepIcon kind="look" />
            <p className="mt-3 font-medium">2. We look</p>
            <p className="mt-1 text-sm text-muted">The blockchain and CoinGecko, read in plain words.</p>
          </li>
          <li className="rounded-2xl border border-line bg-card px-4 py-4">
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
        <rect x="6" y="5" width="14" height="18" rx="2" stroke="#1c1915" strokeWidth="1.8" />
        <path d="M10 5.5h6a1 1 0 0 1 1 1V8H9V6.5a1 1 0 0 1 1-1z" stroke="#1c1915" strokeWidth="1.6" />
        <path d="M10 13h6M10 17h4" stroke="#c2412d" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === "look") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="6" stroke="#1c1915" strokeWidth="1.8" />
        <path d="M16.5 16.5 L22 22" stroke="#1c1915" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="12" cy="12" r="2" fill="#c2412d" />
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
