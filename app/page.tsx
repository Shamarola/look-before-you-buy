import Link from "next/link";
import { CheckForm } from "@/components/check-form";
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
          <p className="text-sm font-semibold tracking-wide text-spot uppercase">A Solana check for normal people</p>
          <h1 className="mt-3 font-serif text-5xl leading-[0.95] font-semibold tracking-tight sm:text-6xl">Spot the Sucker</h1>
          <p className="mt-4 max-w-xl text-xl leading-snug">Check any Solana token before you buy.</p>
          <CheckForm autoFocus />
          <div className="mt-5">
            <h2 className="text-sm font-medium text-muted">Try one</h2>
            <ul className="mt-2 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              {SAMPLE_TOKENS.map((token) => (
                <li key={token.mint}>
                  <Link
                    href={`/check/${token.mint}`}
                    className="flex min-h-14 flex-col justify-center rounded-2xl border border-line bg-card px-4 py-2 hover:border-ink sm:min-w-44"
                  >
                    <span className="font-semibold">{token.symbol}</span>
                    <span className="text-sm text-muted">{token.blurb}</span>
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  href="/example/risky"
                  className="flex min-h-14 flex-col justify-center rounded-2xl border border-risk/30 bg-risk-bg px-4 py-2 text-risk hover:border-risk sm:min-w-52"
                >
                  <span className="font-semibold">See a high-risk result</span>
                  <span className="text-sm">A made-up coin, so you can see red</span>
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

      <section className="mx-auto mt-4 w-full max-w-5xl px-5">
        <h2 className="font-serif text-3xl font-semibold tracking-tight">What the check looks at</h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {[
            ["Can someone create more coins?", "A mint switch can water down everyone else."],
            ["Can someone freeze wallets?", "A freeze can stop you from selling."],
            ["Who holds the supply?", "A few wallets can crash the price by selling."],
            ["Is there money to trade against?", "Thin liquidity means a sale can be hard."],
          ].map(([title, body]) => (
            <li key={title} className="rounded-2xl border border-line bg-card px-4 py-4">
              <p className="font-medium">{title}</p>
              <p className="mt-1 text-sm text-muted">{body}</p>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm">
          <Link href="/how-it-works" className="font-medium underline decoration-line underline-offset-4">
            Read the full rules
          </Link>
        </p>
      </section>
    </main>
  );
}
