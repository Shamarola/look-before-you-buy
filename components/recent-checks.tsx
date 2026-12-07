"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { shortAddress } from "@/lib/format";
import { sanitizeTokenText } from "@/lib/sanitize";
import { clearRecent, readRecent, relativeTime, removeCheck, type RecentCheck } from "@/lib/recent";
import { verdictLabel } from "@/lib/scoring";
import type { VerdictLevel } from "@/lib/types";
import { TokenAvatar } from "./token-avatar";

const PILL: Record<VerdictLevel, string> = {
  green: "bg-okay-bg text-okay",
  yellow: "bg-care-bg text-care",
  red: "bg-risk-bg text-risk",
};

export function RecentChecks() {
  const [items, setItems] = useState<RecentCheck[] | null>(null);

  useEffect(() => {
    const refresh = () => setItems(readRecent());
    refresh();
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);

  if (!items || items.length === 0) return null;

  return (
    <section className="mt-8" aria-label="Recent checks">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold tracking-tight">Recent checks</h2>
        <button
          type="button"
          className="inline-flex min-h-11 items-center text-sm font-medium text-muted underline decoration-white/20 underline-offset-4"
          onClick={() => setItems(clearRecent())}
        >
          Clear history
        </button>
      </div>
      <p className="mt-1 text-sm text-muted">Saved only on this device.</p>
      <ul className="mt-3 flex flex-col gap-2">
        {items.map((item) => {
          const name = sanitizeTokenText(item.name, 48) || shortAddress(item.mint);
          const ticker = sanitizeTokenText(item.symbol?.replace(/^\$/, ""), 16);
          return (
            <li
              key={item.mint}
              className="flex items-center gap-2 rounded-2xl border border-white/15 bg-white/10 px-3 py-2 shadow-[0_12px_32px_rgb(8_4_24/0.25)] backdrop-blur"
            >
              <Link href={`/check/${item.mint}`} className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-2">
                <TokenAvatar mint={item.mint} symbol={item.symbol} imageUrl={item.imageUrl} />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline gap-x-2">
                    <span className="truncate font-semibold">{name}</span>
                    {ticker ? <span className="text-spot">${ticker}</span> : null}
                  </span>
                </span>
                <span className="ml-auto flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
                  <span className={`rounded-full px-3 py-1 text-sm font-semibold ${PILL[item.verdict]}`}>{verdictLabel(item.verdict)}</span>
                  <span className="text-sm font-semibold tabular-nums">{item.score}/100</span>
                  <time className="text-xs text-muted" dateTime={new Date(item.at).toISOString()}>
                    {relativeTime(item.at)}
                  </time>
                </span>
              </Link>
              <button
                type="button"
                className="inline-flex min-h-11 shrink-0 items-center px-2 text-sm text-muted"
                onClick={() => setItems(removeCheck(item.mint))}
              >
                Remove
                <span className="sr-only"> {name}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
