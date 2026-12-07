"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CHAIN_GIVE_UP_MS, CHAIN_SLOW_MS, nextChainPhase, type ChainPhase } from "@/lib/chain-phase";
import { isPubkey } from "@/lib/parse-mint";
import { rememberCheck } from "@/lib/recent";
import { recognizedToken } from "@/lib/recognized";
import { displayRiskScore, scoreToken } from "@/lib/scoring";
import type { TokenIdentity } from "@/lib/token-identity";
import type { FxRates, MarketFacts, OnchainFacts } from "@/lib/types";
import { CheckForm } from "./check-form";
import { ReportView } from "./report-view";

type Lookup = "token" | "pool" | "auto";

const FX_FALLBACK: FxRates = { usd: 1, eur: 0.92, sek: 10.5 };

export function CheckExperience({ address, lookup }: { address: string; lookup: Lookup }) {
  const router = useRouter();
  const [attempt, setAttempt] = useState(0);
  const [activeMint, setActiveMint] = useState(address);
  const [onchain, setOnchain] = useState<OnchainFacts | null>(null);
  const [market, setMarket] = useState<MarketFacts | null>(null);
  const [fx, setFx] = useState<FxRates>(FX_FALLBACK);
  const [chainError, setChainError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [firstMs, setFirstMs] = useState<number | null>(null);
  const [fullMs, setFullMs] = useState<number | null>(null);
  const [identity, setIdentity] = useState<TokenIdentity | null>(null);
  const [done, setDone] = useState(false);
  const [rateNote, setRateNote] = useState<string | null>(null);
  const [chainPhase, setChainPhase] = useState<ChainPhase>("loading");

  useEffect(() => {
    setActiveMint(address);
  }, [address]);

  useEffect(() => {
    if (!isPubkey(address)) return;
    const controller = new AbortController();
    const started = performance.now();
    let sawFirst = false;
    const markFirst = () => {
      if (sawFirst) return;
      sawFirst = true;
      setFirstMs(Math.round(performance.now() - started));
    };
    setOnchain(null);
    setMarket(null);
    setChainError(null);
    setNote(null);
    setFirstMs(null);
    setFullMs(null);
    setDone(false);
    setRateNote(null);
    setChainPhase("loading");
    let chainSettled = false;
    const settleChain = (event: "ready" | "error") => {
      chainSettled = true;
      setChainPhase((phase) => nextChainPhase(phase, event));
    };
    const slowTimer = window.setTimeout(() => {
      if (!chainSettled) setChainPhase((phase) => nextChainPhase(phase, "slow"));
    }, CHAIN_SLOW_MS);
    const giveUpTimer = window.setTimeout(() => {
      if (!chainSettled) setChainPhase((phase) => nextChainPhase(phase, "giveUp"));
    }, CHAIN_GIVE_UP_MS);

    const finish = () => {
      setFullMs(Math.round(performance.now() - started));
      setDone(true);
    };

    async function loadChain(mint: string) {
      const response = await fetch(`/api/onchain/${mint}`, { signal: controller.signal });
      const body = (await response.json()) as { ok?: boolean; message?: string; facts?: OnchainFacts };
      if (response.status === 429) {
        setRateNote(body.message || "Too many checks. Wait a minute and try again.");
        chainSettled = true;
        setChainPhase("ready");
        return null;
      }
      if (controller.signal.aborted) return null;
      if (!body.ok || !body.facts) {
        setChainError(body.message || "Solana didn't answer.");
        settleChain("error");
        return null;
      }
      setOnchain(body.facts);
      setChainError(null);
      settleChain("ready");
      return body.facts;
    }

    async function loadMarket(mint: string, asPool: boolean) {
      const response = await fetch(`/api/market/${mint}${asPool ? "?lookup=pool" : ""}`, { signal: controller.signal });
      const body = (await response.json()) as { fx?: FxRates; market?: MarketFacts; message?: string };
      if (response.status === 429) {
        setRateNote(body.message || "Too many checks. Wait a minute and try again.");
        return null;
      }
      if (body.fx) setFx(body.fx);
      if (body.market) setMarket(body.market);
      return body.market ?? null;
    }

    async function run() {
      try {
        if (lookup === "pool") {
          const found = await loadMarket(address, true);
          markFirst();
          const resolved = found?.resolvedMint;
          if (resolved && isPubkey(resolved)) {
            setActiveMint(resolved);
            if (resolved !== address) {
              setNote("That link was a trading pool. Showing the coin it trades.");
              router.replace(`/check/${resolved}`);
            }
            await loadChain(resolved);
          } else {
            chainSettled = true;
            setChainPhase("ready");
          }
          finish();
          return;
        }

        const chainTask = loadChain(address).then((facts) => {
          markFirst();
          return facts;
        });
        const marketTask = loadMarket(address, false).then((facts) => {
          markFirst();
          return facts;
        });
        const [facts, priced] = await Promise.all([chainTask, marketTask]);

        if (lookup === "auto" && facts && !facts.isMint) {
          const poolMarket = await loadMarket(address, true);
          const resolved = poolMarket?.resolvedMint;
          if (resolved && resolved !== address && isPubkey(resolved)) {
            setNote("That link pointed at a trading pool. Showing the coin it trades.");
            setActiveMint(resolved);
            router.replace(`/check/${resolved}`);
            await loadChain(resolved);
          }
        } else if (priced?.resolvedMint && priced.resolvedMint !== address && isPubkey(priced.resolvedMint)) {
          setActiveMint(priced.resolvedMint);
        }
        finish();
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        if (!controller.signal.aborted) {
          setChainError("The check failed before it finished. Try again.");
          settleChain("error");
        }
        finish();
      }
    }

    void run();
    return () => {
      controller.abort();
      window.clearTimeout(slowTimer);
      window.clearTimeout(giveUpTimer);
    };
  }, [address, lookup, attempt, router]);

  useEffect(() => {
    if (!isPubkey(activeMint)) return;
    const controller = new AbortController();
    setIdentity(null);
    fetch(`/api/identity/${activeMint}`, { signal: controller.signal })
      .then(async (response) => (await response.json()) as { identity?: TokenIdentity })
      .then((body) => {
        if (body.identity) setIdentity(body.identity);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [activeMint]);

  useEffect(() => {
    if (!done || !isPubkey(activeMint)) return;
    if (!market && !onchain) return;
    if (onchain && onchain.found && !onchain.isMint) return;
    const score = scoreToken({ mint: activeMint, onchain, market, scope: "full" });
    const known = recognizedToken(activeMint);
    const symbol = (market?.symbol || identity?.symbol || known?.symbol || "").replace(/^\$/, "") || null;
    const name = market?.name || identity?.name || known?.name || null;
    rememberCheck({
      mint: activeMint,
      symbol,
      name,
      imageUrl: market?.imageUrl || identity?.imageUrl || null,
      verdict: score.verdict,
      score: displayRiskScore(score.points),
      at: Date.now(),
    });
    document.title = `${symbol || name || "Token"} check · Spot the Sucker`;
  }, [done, activeMint, market, onchain, identity]);

  if (!isPubkey(address)) {
    return (
      <main className="mx-auto max-w-3xl px-5 py-8">
        <CheckForm compact />
        <h1 className="font-serif text-4xl font-semibold tracking-tight">That link is missing a token</h1>
        <p className="mt-3 text-muted">Go back and paste a Solana token address, or a link that contains one.</p>
        <Link href="/#check" className="mt-6 inline-flex min-h-11 items-center font-medium underline">
          Back to the check
        </Link>
      </main>
    );
  }

  return (
    <main>
      <div className="mx-auto w-full max-w-3xl px-5 pt-2">
        <CheckForm compact />
      </div>
      {rateNote ? (
        <div role="alert" className="mx-auto mt-4 w-full max-w-3xl px-5">
          <div className="rounded-2xl border border-care/40 bg-care-bg px-4 py-4 text-care">
            <p className="text-base font-semibold">Please wait a minute</p>
            <p className="mt-1 text-sm leading-relaxed">{rateNote}</p>
          </div>
        </div>
      ) : null}
      <ReportView
        mint={activeMint}
        onchain={onchain}
        market={market}
        fx={fx}
        firstMs={firstMs}
        fullMs={fullMs}
        chainError={chainError}
        note={note}
        identity={identity}
        chainPhase={chainPhase}
      />
      {chainError || chainPhase === "timedOut" || (market && !market.available && market.reason !== "NO_API_KEY") ? (
        <div className="mx-auto max-w-3xl px-5">
          <button
            type="button"
            className="min-h-11 rounded-full border border-line bg-card px-4 text-sm font-medium"
            onClick={() => setAttempt((value) => value + 1)}
          >
            Try again
          </button>
        </div>
      ) : null}
    </main>
  );
}
