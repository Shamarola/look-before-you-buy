"use client";

import Link from "next/link";
import { applyChainPendingCopy, holderSourceLabel, supplyPendingValue, type ChainPhase } from "@/lib/chain-phase";
import { ageFrom, convertFromUsd, formatMoney, formatPct, formatSupply, shortAddress } from "@/lib/format";
import { recognizedToken } from "@/lib/recognized";
import { resolveHolders, summarizeHolders } from "@/lib/holders";
import { sanitizeTokenText } from "@/lib/sanitize";
import { shareText, xIntentUrl } from "@/lib/share";
import { displayRiskScore, scoreToken, verdictLabel } from "@/lib/scoring";
import { mergeTokenIdentity, type TokenIdentity } from "@/lib/token-identity";
import type { Candle, FxRates, HolderFact, MarketFacts, OnchainFacts, Reason, ScoreResult } from "@/lib/types";
import { TokenAvatar } from "./token-avatar";
import { useEffect, useMemo, useState } from "react";
import { useCurrency } from "./currency";
import { Attribution } from "./attribution";

const FX_FALLBACK: FxRates = { usd: 1, eur: 0.92, sek: 10.5 };

const WASH: Record<ScoreResult["verdict"], string> = {
  green: "bg-okay-bg text-okay",
  yellow: "bg-care-bg text-care",
  red: "bg-risk-bg text-risk",
};

const PILL_GLOW: Record<ScoreResult["verdict"], string> = {
  green: "bg-okay-bg text-okay shadow-[0_0_18px_rgb(80_200_140/0.45)]",
  yellow: "bg-care-bg text-care shadow-[0_0_18px_rgb(220_160_40/0.4)]",
  red: "bg-risk-bg text-risk shadow-[0_0_18px_rgb(220_80_70/0.45)]",
};

export function ReportView({
  mint,
  onchain,
  market,
  fx = FX_FALLBACK,
  now,
  firstMs,
  fullMs,
  chainError,
  note,
  identity = null,
  mode = "live",
  chainPhase = "ready",
}: {
  mint: string;
  onchain: OnchainFacts | null;
  market: MarketFacts | null;
  fx?: FxRates;
  now?: number;
  firstMs?: number | null;
  fullMs?: number | null;
  chainError?: string | null;
  note?: string | null;
  identity?: TokenIdentity | null;
  mode?: "live" | "example";
  chainPhase?: ChainPhase;
}) {
  const { currency } = useCurrency();
  const [clock, setClock] = useState<number | null>(now ?? null);
  useEffect(() => {
    if (now == null) setClock(Date.now());
  }, [now]);
  const known = recognizedToken(mint);
  const scoredOnchain = useMemo(() => mergeLabels(onchain, market), [onchain, market]);
  const ready = Boolean(scoredOnchain || market);
  const score = ready ? scoreToken({ mint, onchain: scoredOnchain, market, now, scope: "full" }) : null;
  const shown = mergeTokenIdentity({
    coingecko: market?.name || market?.symbol || market?.imageUrl
      ? { name: market?.name ?? null, symbol: market?.symbol ?? null, imageUrl: market?.imageUrl ?? null }
      : null,
    onchain: identity,
    recognized: known,
  });
  const name = sanitizeTokenText(shown.name, 80);
  const symbol = sanitizeTokenText(shown.symbol?.replace(/^\$/, ""), 16);
  const holderView = useMemo(() => resolveHolders(scoredOnchain, market), [scoredOnchain, market]);
  const holders = holderView.holders;

  if (onchain && onchain.found && !onchain.isMint) {
    return (
      <article className="mx-auto w-full max-w-3xl px-5 py-6">
        <Link href="/#check" className="inline-flex min-h-11 items-center text-sm font-medium text-ink">
          ← Check another
        </Link>
        <h1 className="mt-5 font-serif text-4xl font-semibold tracking-tight">That looks like a wallet, not a token</h1>
        <p className="mt-3 max-w-xl text-lg leading-snug">
          This address is on Solana, but it isn&apos;t a coin. It may be someone&apos;s wallet. You can scan the tokens it holds, or go back and paste a token address.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href={`/wallet?address=${mint}`} className="btn-glow inline-flex min-h-11 items-center rounded-full px-5 font-semibold">
            Scan this address
          </Link>
          <Link href="/#check" className="inline-flex min-h-11 items-center rounded-full border border-line bg-card px-5 font-medium">
            Check a token
          </Link>
        </div>
        <p className="mt-6 break-all font-mono text-sm text-muted">{mint}</p>
      </article>
    );
  }

  return (
    <article
      className="mx-auto w-full max-w-3xl px-5 py-6"
      data-first-verdict-ms={firstMs ?? ""}
      data-full-check-ms={fullMs ?? ""}
      data-verdict={score?.verdict ?? "pending"}
    >
      <Link href="/#check" className="inline-flex min-h-11 items-center text-sm font-medium text-muted hover:text-ink">
        ← Check another
      </Link>

      {mode === "example" ? (
        <p className="mt-4 rounded-2xl border border-risk/30 bg-risk-bg px-4 py-3 text-sm text-risk">
          Made-up example, so you can see a high-risk result. This is not a real coin and not a real price.
        </p>
      ) : null}
      {note ? <p className="mt-4 rounded-2xl bg-card px-4 py-3 text-sm text-ink">{note}</p> : null}
      {chainError ? (
        <p role="alert" className="mt-4 rounded-2xl bg-risk-bg px-4 py-3 text-sm text-risk">
          {chainError}
        </p>
      ) : null}
      {market && !market.available && market.reason === "NO_API_KEY" ? (
        <p className="mt-4 rounded-2xl border border-line bg-card px-4 py-3 text-sm leading-relaxed">
          Price, liquidity, and the chart aren&apos;t connected yet. The blockchain checks below are still real.
        </p>
      ) : null}

      <section aria-live="polite" className={`rise mt-5 rounded-3xl border border-white/15 bg-white/10 p-5 shadow-[0_20px_60px_rgb(8_4_24/0.35)] backdrop-blur-xl sm:p-7 ${score ? WASH[score.verdict] : ""}`}>
        <div className="flex flex-col gap-3 sm:grid sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
          <div className="flex min-w-0 items-center gap-3">
            <TokenAvatar mint={mint} symbol={symbol} imageUrl={shown.imageUrl} />
            <div className="min-w-0">
              <h1 className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-3xl font-semibold tracking-tight">
                {name ? <span className="min-w-0 break-words">{name}</span> : null}
                {symbol ? <span className="shrink-0 text-spot">${symbol}</span> : null}
                {!name && !symbol ? <span>This token</span> : null}
              </h1>
              <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-muted">
                <code className="font-mono text-xs text-ink">{shortAddress(mint)}</code>
                <CopyButton text={mint} label="Copy address" copiedLabel="Address copied" />
                {market?.coingeckoCoinId ? <span>Listed on CoinGecko</span> : null}
              </p>
            </div>
          </div>
          {score ? (
            <span className={`inline-flex min-h-11 w-fit items-center rounded-full px-3 text-sm font-semibold ${PILL_GLOW[score.verdict]}`}>
              {score.waiting ? "Early read · " : ""}
              {verdictLabel(score.verdict)}
            </span>
          ) : (
            <div className="skeleton h-11 w-32 rounded-full" />
          )}
        </div>

        {score ? (
          <div className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-center">
            <RiskRing points={score.points} verdict={score.verdict} />
            <div className="min-w-0">
              <p className="max-w-xl text-lg leading-snug">{score.summary}</p>
              <p className="mt-3 text-sm opacity-80">Not financial advice. A checklist, not a promise.</p>
            </div>
          </div>
        ) : (
          <CheckingSteps chainReady={Boolean(onchain)} marketReady={Boolean(market)} />
        )}
        <KeyStats market={market} holders={holders} currency={currency} fx={fx} />
        {mode === "live" && score && !score.waiting ? (
          <ShareActions
            mint={mint}
            name={name}
            symbol={symbol}
            verdict={verdictLabel(score.verdict)}
            score={displayRiskScore(score.points)}
          />
        ) : null}
      </section>

      <section className="mt-8" aria-label="Reasons">
        <h2 className="font-serif text-2xl font-semibold tracking-tight">Why we say that</h2>
        {score ? (
          <ReasonList reasons={applyChainPendingCopy(score.reasons, onchain ? "ready" : chainPhase)} />
        ) : (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="skeleton h-28 w-full" />
            <div className="skeleton h-28 w-full" />
            <div className="skeleton h-28 w-full sm:col-span-2" />
          </div>
        )}
        <p className="mt-3 text-sm">
          <Link href="/how-it-works" className="font-medium underline decoration-line underline-offset-4">
            How we decide
          </Link>
        </p>
      </section>

      <Facts market={market} onchain={onchain} currency={currency} fx={fx} now={clock} chainPhase={onchain ? "ready" : chainPhase} />
      {market?.launchpad && !market.launchpad.completed ? (
        <LaunchCurve percent={market.launchpad.graduationPct} />
      ) : null}
      <HolderChart
        holders={holders}
        source={holderView.source}
        poolAddresses={(market?.pools ?? []).map((pool) => pool.address)}
        chainPhase={onchain ? "ready" : chainPhase}
      />
      {market?.available ? <Chart candles={market.candles} currency={currency} fx={fx} /> : null}
      {market?.available ? <Pools market={market} currency={currency} fx={fx} /> : null}
      <MoreDetail market={market} />

      <div className="mt-6">
        <Attribution />
      </div>
    </article>
  );
}

function MoreDetail({ market }: { market: MarketFacts | null }) {
  if (!market?.available) return null;
  const lines: string[] = [];
  if (market.trade) {
    lines.push(`In the last day there were ${market.trade.buys24h.toLocaleString("en-US")} buys and ${market.trade.sells24h.toLocaleString("en-US")} sells.`);
  }
  if (market.lpLock === "locked") lines.push("The trading money looks locked or burned.");
  else if (market.lpLock === "unlocked") lines.push("The trading money does not look locked.");
  else lines.push("We couldn't tell if the trading money is locked in the pool.");
  if (market.sellTaxPct != null) lines.push(`CoinGecko reports a sell fee of about ${Math.round(market.sellTaxPct)}%.`);
  if (market.buyTaxPct != null) lines.push(`CoinGecko reports a buy fee of about ${Math.round(market.buyTaxPct)}%.`);
  if (market.holderCount != null) lines.push(`About ${market.holderCount.toLocaleString("en-US")} wallets hold this.`);
  if (market.priceChange7dPct != null) lines.push(`Over a week, the price changed ${formatPct(market.priceChange7dPct, 0)}.`);
  if (lines.length === 0) return null;
  return (
    <details className="mt-8 rounded-2xl border border-line bg-card px-4 py-3">
      <summary className="flex min-h-11 cursor-pointer items-center font-medium">More detail</summary>
      <ul className="mt-2 flex flex-col gap-2 text-sm leading-relaxed text-muted">
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </details>
  );
}

const PILL: Record<Reason["severity"], { label: string; className: string }> = {
  good: { label: "Pass", className: "bg-okay-bg text-okay" },
  warn: { label: "Careful", className: "bg-care-bg text-care" },
  bad: { label: "Fail", className: "bg-risk-bg text-risk" },
  info: { label: "Note", className: "bg-paper text-ink" },
};

function ReasonCard({ reason, className = "" }: { reason: Reason; className?: string }) {
  const pill = PILL[reason.severity];
  return (
    <li className={`card-in min-w-0 rounded-2xl border border-line bg-card px-4 py-3.5 ${className}`}>
      <div className="flex items-start gap-3">
        <ReasonIcon severity={reason.severity} />
        <div className="min-w-0 flex-1">
          <span className={`inline-flex min-h-7 items-center rounded-full px-2.5 text-xs font-semibold ${pill.className}`}>
            {pill.label}
          </span>
          <p className="mt-2 text-base leading-snug font-medium">{reason.title}</p>
        </div>
      </div>
      <details className="reason mt-2">
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-medium text-ink underline decoration-line underline-offset-4">
          Why this matters
        </summary>
        <p className="why-body pb-1 text-sm leading-relaxed text-muted">{reason.why}</p>
      </details>
    </li>
  );
}

function ReasonList({ reasons }: { reasons: Reason[] }) {
  const [open, setOpen] = useState(false);
  const first = reasons.slice(0, 3);
  const rest = reasons.slice(3);
  return (
    <>
      <ol className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {first.map((reason) => (
          <ReasonCard key={reason.id} reason={reason} />
        ))}
      </ol>
      {rest.length > 0 ? (
        <button
          type="button"
          className="mt-3 inline-flex min-h-11 items-center text-sm font-medium underline decoration-line underline-offset-4"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? "Hide the other reasons" : `Show ${rest.length} more reasons`}
        </button>
      ) : null}
      {open ? (
        <ol className="mt-2 grid gap-3 sm:grid-cols-2">
          {rest.map((reason) => (
            <ReasonCard key={reason.id} reason={reason} />
          ))}
        </ol>
      ) : null}
    </>
  );
}

function RiskRing({ points, verdict }: { points: number; verdict: ScoreResult["verdict"] }) {
  const radius = 28;
  const circ = 2 * Math.PI * radius;
  const shown = displayRiskScore(points);
  const offset = circ * (1 - shown / 100);
  const color = verdict === "green" ? "#8eecc4" : verdict === "yellow" ? "#ffd58a" : "#ffb4ae";
  return (
    <div
      className="relative h-28 w-28 shrink-0"
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={shown}
      aria-label={`Risk score ${shown} out of 100`}
    >
      <svg viewBox="0 0 72 72" className="h-28 w-28 -rotate-90">
        <circle cx="36" cy="36" r={radius} fill="none" stroke="rgb(255 255 255 / 0.16)" strokeWidth="6" />
        <circle
          cx="36"
          cy="36"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          className="meter-fill"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center px-3 text-center">
        <span className="text-xs leading-none font-medium tracking-wide">Risk score</span>
        <span className="mt-1 text-xl leading-none font-semibold tabular-nums">{shown}</span>
        <span className="mt-1 text-[11px] leading-none font-medium tabular-nums">/100</span>
      </div>
    </div>
  );
}

function KeyStats({
  market,
  holders,
  currency,
  fx,
}: {
  market: MarketFacts | null;
  holders: HolderFact[];
  currency: "usd" | "eur" | "sek";
  fx: FxRates;
}) {
  const top = holders.find((holder) => !holder.isBurn) ?? holders[0];
  const cells = [
    { label: "Liquidity", value: market ? formatMoney(market.liquidityUsd, currency, fx) : "—" },
    { label: "Holders", value: market?.holderCount != null ? market.holderCount.toLocaleString("en-US") : holders.length ? String(holders.length) : "—" },
    { label: "Top holder", value: top ? `${Math.round(top.pct)}%` : "—" },
  ];
  return (
    <dl className="mt-6 grid grid-cols-3 gap-2">
      {cells.map((cell) => (
        <div key={cell.label} className="min-w-0 rounded-2xl border border-white/10 bg-white/5 px-3 py-2">
          <dt className="text-xs text-muted">{cell.label}</dt>
          <dd className="mt-1 text-sm leading-snug font-semibold break-words tabular-nums">{cell.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function CheckingSteps({ chainReady, marketReady }: { chainReady: boolean; marketReady: boolean }) {
  const steps = [
    { label: "Reading the token on Solana", done: chainReady },
    { label: "Checking price and pools", done: marketReady },
    { label: "Writing the verdict", done: false },
  ];
  return (
    <div className="mt-5">
      <p className="text-base font-medium">Checking this token</p>
      <ol className="mt-3 flex flex-col gap-2 text-sm">
        {steps.map((step) => (
          <li key={step.label} className="flex min-h-11 items-center gap-2">
            <span
              className={`flex h-5 w-5 items-center justify-center rounded-full border text-[11px] ${step.done ? "border-[#8eecc4] bg-[#14915a] text-white" : "border-white/25 text-transparent"}`}
              aria-hidden="true"
            >
              ✓
            </span>
            <span className={step.done ? "text-ink" : "text-muted"}>{step.done ? step.label : `${step.label}…`}</span>
          </li>
        ))}
      </ol>
      <p className="text-sm text-muted">This usually takes a second or two. The verdict fills in as each part answers.</p>
    </div>
  );
}

function ReasonIcon({ severity }: { severity: Reason["severity"] }) {
  const tone = severity === "good" ? "#8eecc4" : severity === "bad" ? "#ffb4ae" : severity === "warn" ? "#ffd58a" : "#ddd4f7";
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" className="mt-0.5 shrink-0">
      <circle cx="14" cy="14" r="12" fill="none" stroke={tone} strokeWidth="1.6" />
      {severity === "good" ? (
        <path d="M8.5 14.5 L12 18 L19.5 10" fill="none" stroke={tone} strokeWidth="1.8" strokeLinecap="round" />
      ) : severity === "bad" ? (
        <path d="M10 10 L18 18 M18 10 L10 18" fill="none" stroke={tone} strokeWidth="1.8" strokeLinecap="round" />
      ) : (
        <path d="M14 8v8M14 19.5v.5" fill="none" stroke={tone} strokeWidth="1.8" strokeLinecap="round" />
      )}
    </svg>
  );
}

function LaunchCurve({ percent }: { percent: number | null }) {
  const width = percent == null ? 8 : Math.max(4, Math.min(100, percent));
  return (
    <section className="mt-8">
      <h2 className="font-serif text-2xl font-semibold tracking-tight">Launch curve</h2>
      <p className="mt-2 text-sm text-muted">
        {percent == null
          ? "This coin is still on a launch curve, before a normal trading pool."
          : `About ${Math.round(percent)}% of the way to leaving the launch curve. Price and liquidity can jump when that finishes.`}
      </p>
      <div className="mt-3 h-3 overflow-hidden rounded-full bg-line" aria-hidden="true">
        <div className="h-full rounded-full bg-care" style={{ width: `${width}%` }} />
      </div>
    </section>
  );
}

function HolderChart({
  holders,
  source,
  poolAddresses,
  chainPhase,
}: {
  holders: HolderFact[];
  source: "chain" | "coingecko" | null;
  poolAddresses: string[];
  chainPhase: ChainPhase;
}) {
  const summary = summarizeHolders(holders, poolAddresses);
  const sourceLabel = holderSourceLabel(source, chainPhase);
  const preview = source !== "chain" && (chainPhase === "loading" || chainPhase === "slow" || chainPhase === "timedOut" || chainPhase === "error");
  if (summary.display.length === 0) {
    if (chainPhase !== "loading" && chainPhase !== "slow" && chainPhase !== "timedOut" && chainPhase !== "error") return null;
    return (
      <section className="mt-8" aria-labelledby="holders-heading">
        <h2 id="holders-heading" className="font-serif text-2xl font-semibold tracking-tight">
          Who holds the supply
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted" aria-live="polite">
          {chainPhase === "timedOut" || chainPhase === "error"
            ? "Solana didn't return a holder list, and CoinGecko didn't have one either."
            : chainPhase === "slow"
              ? "Still reading the largest wallets on Solana. This is taking longer than usual."
              : "Reading the largest wallets on Solana. This usually finishes within a few seconds."}
        </p>
      </section>
    );
  }
  const headline =
    summary.walletCount > 0
      ? `Top ${summary.walletCount} wallet${summary.walletCount === 1 ? "" : "s"} own ${Math.round(summary.walletPct)}%`
      : "No personal wallets in the top accounts";
  return (
    <section className="mt-8" aria-labelledby="holders-heading">
      <h2 id="holders-heading" className="font-serif text-2xl font-semibold tracking-tight">
        Who holds the supply
      </h2>
      <p className="mt-1 text-lg font-semibold">{headline}</p>
      <p className="mt-1 text-sm leading-relaxed text-muted">
        Burn addresses and known pools are labeled and left out of that figure. The bar is that share of the supply.
      </p>
      <p className={`mt-1 text-sm leading-relaxed ${preview ? "text-muted" : "text-xs tracking-wide text-muted uppercase"}`} aria-live="polite">
        {sourceLabel}
      </p>
      <ul className="mt-4 flex flex-col gap-4">
        {summary.display.map((row) => {
          const width = Math.max(4, Math.min(100, row.pct));
          const name =
            row.role === "burn"
              ? "Burned"
              : sanitizeTokenText(row.label, 48) || (row.role === "pool" ? "Trading pool" : shortAddress(row.owner));
          const role = row.role === "burn" ? "Burned" : row.role === "pool" ? "Pool" : null;
          const bar = row.role === "burn" ? "bg-white/45" : row.role === "pool" ? "bg-care" : "bg-spot";
          const pct = Math.round(row.pct);
          return (
            <li key={row.owner} className="min-w-0">
              <div className="flex items-baseline justify-between gap-3 text-base">
                <span className="min-w-0 truncate">
                  {name}
                  {role ? <span className="text-sm text-muted"> · {role}</span> : null}
                </span>
                <span className="shrink-0 font-semibold tabular-nums">{pct}%</span>
              </div>
              <div className="mt-1.5 h-4 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
                <div className={`h-full rounded-full ${bar}`} style={{ width: `${width}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Facts({
  market,
  onchain,
  currency,
  fx,
  now,
  chainPhase,
}: {
  market: MarketFacts | null;
  onchain: OnchainFacts | null;
  currency: "usd" | "eur" | "sek";
  fx: FxRates;
  now: number | null;
  chainPhase: ChainPhase;
}) {
  const age = now == null ? null : ageFrom(market?.poolCreatedAt ?? null, now);
  const fdvTrustworthy =
    market?.fdvUsd == null || market.marketCapUsd == null || market.fdvUsd >= market.marketCapUsd * 0.95;
  const poolValue =
    !market || now == null
      ? null
      : age
        ? age.ms < 14 * 86_400_000
          ? `${age.phrase} ago`
          : age.phrase
        : "—";
  if (market && !market.available) {
    const supply = onchain?.isMint ? formatSupply(onchain.supplyRaw, onchain.decimals) : null;
    return (
      <section className="mt-10" aria-label="Key numbers">
        <h2 className="font-serif text-2xl font-semibold tracking-tight">The numbers</h2>
        <p className="mt-2 text-sm text-muted">Trading numbers will show here once CoinGecko answers.</p>
        {supply ? (
          <div className="mt-3 max-w-xs rounded-2xl border border-line bg-card px-4 py-3">
            <p className="text-sm text-muted">Coins that exist</p>
            <p className="mt-1 font-serif text-2xl tracking-tight tabular-nums">{supply}</p>
            <p className="mt-1 text-xs text-muted">The supply written on the blockchain</p>
          </div>
        ) : null}
      </section>
    );
  }
  const items = [
    { label: "Price", hint: "What one coin last traded for", value: market ? formatMoney(market.priceUsd, currency, fx) : null },
    { label: "Market cap", hint: "Price times the coins counted in circulation", value: market ? formatMoney(market.marketCapUsd, currency, fx) : null },
    {
      label: "Full supply value",
      hint: fdvTrustworthy
        ? "Price times every coin that exists"
        : "CoinGecko's full-supply figure was lower than the market size, so we left it out",
      value: !market ? null : fdvTrustworthy ? formatMoney(market.fdvUsd, currency, fx) : "Left out",
    },
    { label: "Liquidity", hint: "Money sitting in trading pools", value: market ? formatMoney(market.liquidityUsd, currency, fx) : null },
    { label: "24h volume", hint: "How much traded in a day", value: market ? formatMoney(market.volume24hUsd, currency, fx) : null },
    {
      label: "Oldest pool",
      hint: "The oldest busy pool we found, not always the coin's birthday",
      value: poolValue,
    },
    {
      label: "24h change",
      hint: "How the price moved since yesterday",
      value: market ? formatPct(market.priceChange24hPct, 1) : null,
    },
    {
      label: "Coins that exist",
      hint: onchain ? "The supply written on the blockchain" : (supplyPendingValue(chainPhase)?.hint ?? "The supply written on the blockchain"),
      value: onchain?.isMint
        ? formatSupply(onchain.supplyRaw, onchain.decimals)
        : onchain
          ? "—"
          : (supplyPendingValue(chainPhase)?.value ?? null),
    },
  ];

  return (
    <section className="mt-10" aria-label="Key numbers">
      <h2 className="font-serif text-2xl font-semibold tracking-tight">The numbers</h2>
      <dl className="mt-3 grid grid-cols-2 gap-3">
        {items.map((item) => (
          <div key={item.label} className="min-w-0 rounded-2xl border border-line bg-card px-4 py-3">
            <dt className="text-sm text-muted">{item.label}</dt>
            <dd className="mt-1 font-serif text-xl tracking-tight break-words tabular-nums sm:text-2xl">
              {item.value == null ? <span className="skeleton inline-block h-7 w-20 align-middle" /> : item.value}
            </dd>
            <p className="mt-1 text-xs leading-snug text-muted">{item.hint}</p>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Chart({ candles, currency, fx }: { candles: Candle[]; currency: "usd" | "eur" | "sek"; fx: FxRates }) {
  if (candles.length < 2) {
    return (
      <section className="mt-8">
        <h2 className="font-serif text-2xl font-semibold tracking-tight">Price chart</h2>
        <p className="mt-2 text-sm text-muted">No hourly chart yet. CoinGecko may not have candles for this coin.</p>
      </section>
    );
  }
  const prices = candles.map((candle) => convertFromUsd(candle.c, currency, fx));
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const span = max - min || Math.abs(max) || 1;
  const width = 640;
  const height = 168;
  const coords = prices.map((price, index) => {
    const x = (index / (prices.length - 1)) * width;
    const y = height - 12 - ((price - min) / span) * (height - 24);
    return [x, y] as const;
  });
  const line = coords.map((point, index) => `${index === 0 ? "M" : "L"}${point[0].toFixed(1)},${point[1].toFixed(1)}`).join(" ");
  const area = `${line} L${width},${height} L0,${height} Z`;
  const last = prices[prices.length - 1];
  const first = prices[0];
  const up = last >= first;
  const summary = `Price moved from ${formatMoney(candles[0].c, currency, fx)} to ${formatMoney(candles[candles.length - 1].c, currency, fx)} across ${candles.length} hourly candles.`;

  return (
    <section className="mt-8">
      <h2 className="font-serif text-2xl font-semibold tracking-tight">Recent price</h2>
      <p className="mt-1 text-sm text-muted">About the last two days, from the busiest pool.</p>
      <div className="mt-3 rounded-2xl border border-line bg-card p-3">
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={summary} className="h-40 w-full">
          <path d={area} fill={up ? "rgb(142 236 196 / 22%)" : "rgb(255 180 174 / 22%)"} />
          <path d={line} fill="none" stroke={up ? "#8eecc4" : "#ffb4ae"} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" />
        </svg>
        <p className="sr-only">{summary}</p>
      </div>
    </section>
  );
}

function Pools({ market, currency, fx }: { market: MarketFacts | null; currency: "usd" | "eur" | "sek"; fx: FxRates }) {
  return (
    <section className="mt-8">
      <h2 className="font-serif text-2xl font-semibold tracking-tight">Top pools</h2>
      {!market ? (
        <div className="skeleton mt-3 h-16 w-full" />
      ) : market.pools.length === 0 ? (
        <p className="mt-2 text-sm text-muted">No trading pools to show.</p>
      ) : (
        <ul className="mt-3 flex flex-col gap-2">
          {market.pools.map((pool) => (
            <li key={pool.address} className="rounded-2xl border border-line bg-card px-4 py-3">
              <p className="font-medium">{pool.name}</p>
              <p className="mt-1 text-sm text-muted">
                Liquidity {formatMoney(pool.reserveUsd, currency, fx)} · 24h volume {formatMoney(pool.volume24hUsd, currency, fx)}
                {pool.dex ? ` · ${pool.dex}` : ""}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function CopyButton({ text, label, copiedLabel }: { text: string; label: string; copiedLabel: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="inline-flex min-h-11 items-center underline decoration-line underline-offset-4"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1600);
        } catch {
          setCopied(false);
        }
      }}
    >
      {copied ? copiedLabel : label}
    </button>
  );
}

function ShareActions({
  mint,
  name,
  symbol,
  verdict,
  score,
}: {
  mint: string;
  name: string | null;
  symbol: string | null;
  verdict: string;
  score: number;
}) {
  const text = shareText({ symbol, name, verdict, score });
  const [pageUrl, setPageUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setPageUrl(`${window.location.origin}/check/${mint}`);
  }, [mint]);

  return (
    <div className="mt-5 flex flex-wrap items-center gap-2">
      <a
        className="btn-glow inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold"
        href={pageUrl ? xIntentUrl(text, pageUrl) : undefined}
        target="_blank"
        rel="noopener noreferrer"
        aria-disabled={pageUrl ? undefined : true}
        onClick={(event) => {
          if (!pageUrl) event.preventDefault();
        }}
      >
        Share on X
      </a>
      <button
        type="button"
        className="inline-flex min-h-11 items-center rounded-full border border-white/15 bg-white/10 px-4 text-sm font-medium"
        onClick={async () => {
          const url = pageUrl || `${window.location.origin}/check/${mint}`;
          try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1600);
          } catch {
            setCopied(false);
          }
        }}
      >
        {copied ? "Link copied" : "Copy link"}
      </button>
    </div>
  );
}

function mergeLabels(onchain: OnchainFacts | null, market: MarketFacts | null): OnchainFacts | null {
  if (!onchain || !market || Object.keys(market.holderLabels).length === 0) return onchain;
  return {
    ...onchain,
    holders: onchain.holders.map((holder) => ({
      ...holder,
      label: market.holderLabels[holder.owner] ?? holder.label ?? null,
    })),
  };
}
