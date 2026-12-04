"use client";

import Link from "next/link";
import { ageFrom, convertFromUsd, formatMoney, formatPct, formatSupply, shortAddress } from "@/lib/format";
import { recognizedToken } from "@/lib/recognized";
import { scoreToken, verdictLabel } from "@/lib/scoring";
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

const NUB: Record<string, string> = {
  bad: "bg-risk",
  warn: "bg-care",
  info: "bg-ink/40",
  good: "bg-okay",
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
  const name = shown.name;
  const symbol = shown.symbol?.replace(/^\$/, "") || null;
  const holders = scoredOnchain?.holders ?? [];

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
          <Link href={`/wallet?address=${mint}`} className="inline-flex min-h-11 items-center rounded-full bg-ink px-5 font-semibold text-card">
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
      <Link href="/#check" className="text-sm font-medium text-muted hover:text-ink">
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

      <header className="mt-5 flex items-center gap-3">
        <TokenAvatar mint={mint} symbol={symbol} imageUrl={shown.imageUrl} />
        <div className="min-w-0">
          <h1 className="flex flex-wrap items-baseline gap-x-3 gap-y-1 font-serif text-3xl font-semibold tracking-tight">
            {name ? <span className="min-w-0 break-words">{name}</span> : null}
            {symbol ? <span className="shrink-0">${symbol}</span> : null}
            {!name && !symbol ? <span>This token</span> : null}
          </h1>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-muted">
            {symbol ? <span className="font-medium text-ink">{symbol}</span> : null}
            <code className="rounded-md bg-card px-1.5 py-0.5">{shortAddress(mint)}</code>
            <CopyButton text={mint} label="Copy address" copiedLabel="Address copied" />
            {market?.coingeckoCoinId ? <span>Listed on CoinGecko</span> : null}
          </p>
        </div>
      </header>

      {score ? (
        <section aria-live="polite" className={`rise mt-6 rounded-[28px] px-6 py-7 sm:px-8 ${WASH[score.verdict]}`}>
          <p className="text-sm font-semibold tracking-wide uppercase">
            {score.waiting ? "Early read" : score.partial ? "Partial check" : "Full check"}
          </p>
          <h2 className="mt-2 font-serif text-5xl leading-none font-semibold tracking-tight sm:text-6xl">
            {verdictLabel(score.verdict)}
          </h2>
          <p className="mt-4 max-w-xl text-lg leading-snug">{score.summary}</p>
          <p className="mt-4 text-sm opacity-80">Not financial advice. A checklist, not a promise.</p>
        </section>
      ) : (
        <section aria-busy="true" aria-live="polite" className="mt-6 rounded-[28px] bg-card px-6 py-7">
          <div className="skeleton h-4 w-24" />
          <div className="skeleton mt-4 h-14 w-2/3" />
          <p className="mt-4 text-muted">Reading this token on Solana and checking the markets…</p>
        </section>
      )}

      <section className="mt-8" aria-label="Reasons">
        <h2 className="font-serif text-2xl font-semibold tracking-tight">Why we say that</h2>
        {score ? (
          <ReasonList reasons={score.reasons} />
        ) : (
          <div className="mt-3 space-y-2">
            <div className="skeleton h-16 w-full" />
            <div className="skeleton h-16 w-full" />
            <div className="skeleton h-16 w-full" />
          </div>
        )}
        <p className="mt-3 text-sm">
          <Link href="/how-it-works" className="font-medium underline decoration-line underline-offset-4">
            How we decide
          </Link>
        </p>
      </section>

      <Facts market={market} onchain={onchain} currency={currency} fx={fx} now={clock} />
      {market?.launchpad && !market.launchpad.completed ? (
        <LaunchCurve percent={market.launchpad.graduationPct} />
      ) : null}
      <Holders holders={holders} />
      {market?.available ? <Chart candles={market.candles} currency={currency} fx={fx} /> : null}
      {market?.available ? <Pools market={market} currency={currency} fx={fx} /> : null}
      <MoreDetail market={market} />

      <div className="mt-8 flex flex-wrap items-center gap-3">
        {mode === "live" ? <ShareButton symbol={symbol ?? ""} /> : null}
      </div>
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

function ReasonList({ reasons }: { reasons: Reason[] }) {
  const [open, setOpen] = useState(false);
  const first = reasons.slice(0, 3);
  const rest = reasons.slice(3);
  return (
    <>
      <ol className="mt-3 flex flex-col gap-2">
        {first.map((reason) => (
          <li key={reason.id} className="min-w-0 rounded-2xl border border-line bg-card px-4 py-3.5">
            <p className="flex items-start gap-3 text-base leading-snug font-medium">
              <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${NUB[reason.severity]}`} aria-hidden="true" />
              <span>{reason.title}</span>
            </p>
            <p className="mt-1 pl-6 text-sm leading-relaxed text-muted">{reason.why}</p>
          </li>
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
        <ol className="mt-2 flex flex-col gap-2">
          {rest.map((reason) => (
            <li key={reason.id} className="min-w-0 rounded-2xl border border-line bg-card px-4 py-3.5">
              <p className="flex items-start gap-3 font-medium">
                <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${NUB[reason.severity]}`} aria-hidden="true" />
                <span>{reason.title}</span>
              </p>
              <p className="mt-1 pl-6 text-sm leading-relaxed text-muted">{reason.why}</p>
            </li>
          ))}
        </ol>
      ) : null}
    </>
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

function Holders({ holders }: { holders: HolderFact[] }) {
  const rows = [...holders].filter((holder) => holder.pct > 0).sort((a, b) => b.pct - a.pct).slice(0, 10);
  if (rows.length === 0) return null;
  return (
    <section className="mt-8" aria-label="Biggest wallets">
      <h2 className="font-serif text-2xl font-semibold tracking-tight">Biggest wallets</h2>
      <p className="mt-1 text-sm text-muted">Share of the coins we could see. A pool or a burn address is not the same as a person.</p>
      <ol className="mt-3 flex flex-col gap-2">
        {rows.map((holder) => (
          <li key={holder.owner} className="flex min-w-0 items-center gap-3 rounded-2xl border border-line bg-card px-4 py-3">
            <span className="w-14 shrink-0 font-serif text-xl tabular-nums">{Math.round(holder.pct)}%</span>
            <span className="min-w-0 truncate text-sm">
              {holder.isBurn ? "Burned" : holder.label || shortAddress(holder.owner)}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Facts({
  market,
  onchain,
  currency,
  fx,
  now,
}: {
  market: MarketFacts | null;
  onchain: OnchainFacts | null;
  currency: "usd" | "eur" | "sek";
  fx: FxRates;
  now: number | null;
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
      hint: "The supply written on the blockchain",
      value: onchain?.isMint ? formatSupply(onchain.supplyRaw, onchain.decimals) : onchain ? "—" : null,
    },
  ];

  return (
    <section className="mt-10" aria-label="Key numbers">
      <h2 className="font-serif text-2xl font-semibold tracking-tight">The numbers</h2>
      <dl className="mt-3 grid grid-cols-2 gap-3">
        {items.map((item) => (
          <div key={item.label} className="min-w-0 rounded-2xl border border-line bg-card px-4 py-3">
            <dt className="text-sm text-muted">{item.label}</dt>
            <dd className="mt-1 font-serif text-2xl tracking-tight break-words tabular-nums">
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
          <path d={area} fill={up ? "rgb(14 107 60 / 14%)" : "rgb(159 45 34 / 14%)"} />
          <path d={line} fill="none" stroke={up ? "#0e6b3c" : "#9f2d22"} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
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
      className="underline decoration-line underline-offset-4"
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

function ShareButton({ symbol }: { symbol: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="min-h-11 rounded-full bg-ink px-4 text-sm font-semibold text-card"
      onClick={async () => {
        const url = window.location.href;
        const text = symbol
          ? `Spot the Sucker — check ${symbol} before you buy.`
          : "Spot the Sucker — check this token before you buy.";
        if (navigator.share) {
          try {
            await navigator.share({ title: "Spot the Sucker", text, url });
            return;
          } catch {
            /* dismissed */
          }
        }
        try {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1600);
        } catch {
          setCopied(false);
        }
      }}
    >
      {copied ? "Link copied" : "Share this check"}
    </button>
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
