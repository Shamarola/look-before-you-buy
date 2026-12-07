"use client";

import { WalletReadyState, type WalletName } from "@solana/wallet-adapter-base";
import { PhantomWalletAdapter } from "@solana/wallet-adapter-phantom";
import { ConnectionProvider, useWallet, WalletProvider } from "@solana/wallet-adapter-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { formatBalance, formatMoney } from "@/lib/format";
import { isPubkey } from "@/lib/parse-mint";
import type { FxRates, VerdictLevel } from "@/lib/types";
import { useCurrency } from "./currency";

type Holding = {
  mint: string;
  symbol: string | null;
  name: string | null;
  imageUrl: string | null;
  uiAmount: number;
  valueUsd: number | null;
  verdict: VerdictLevel;
  summary: string;
};

type ScanResponse = {
  ok: boolean;
  message?: string;
  fx?: FxRates;
  hidden?: number;
  coingecko?: boolean;
  holdings?: Holding[];
  tookMs?: number;
};

const PILL: Record<VerdictLevel, string> = {
  green: "bg-okay-bg text-okay",
  yellow: "bg-care-bg text-care",
  red: "bg-risk-bg text-risk",
};

const LABEL: Record<VerdictLevel, string> = {
  green: "Looks okay",
  yellow: "Be careful",
  red: "High risk",
};

/** Public mainnet only. Never put a keyed RPC URL in a NEXT_PUBLIC variable. */
const PUBLIC_RPC = "https://api.mainnet-beta.solana.com";

export function WalletScreen({ initialAddress }: { initialAddress?: string }) {
  const endpoint = PUBLIC_RPC;
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const wallets = useMemo(() => (ready ? [new PhantomWalletAdapter()] : []), [ready]);

  return (
    <ConnectionProvider endpoint={endpoint}>
      <WalletProvider wallets={wallets} autoConnect>
        <WalletScan ready={ready} initialAddress={initialAddress} />
      </WalletProvider>
    </ConnectionProvider>
  );
}

function WalletScan({ ready, initialAddress }: { ready: boolean; initialAddress?: string }) {
  const { currency } = useCurrency();
  const { wallets, select, connect, connected, connecting, publicKey, disconnect, wallet } = useWallet();
  const pending = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [scan, setScan] = useState<ScanResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [pasted, setPasted] = useState(initialAddress ?? "");
  const [manualOwner, setManualOwner] = useState<string | null>(null);

  useEffect(() => {
    if (!pending.current || wallet?.adapter.name !== "Phantom" || connected || connecting) return;
    pending.current = false;
    connect().catch((err: unknown) => {
      setError(err instanceof Error ? friendlyWalletError(err.message) : "Phantom didn't connect.");
    });
  }, [wallet, connected, connecting, connect]);

  useEffect(() => {
    const owner = manualOwner || publicKey?.toBase58() || "";
    if (!owner) {
      setScan(null);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    fetch("/api/wallet/scan", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ owner }),
      signal: controller.signal,
    })
      .then(async (response) => (await response.json()) as ScanResponse)
      .then((body) => {
        setScan(body);
        if (!body.ok) setError(body.message || "The wallet scan failed.");
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError("The wallet scan failed.");
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [publicKey, manualOwner]);

  useEffect(() => {
    if (initialAddress && isPubkey(initialAddress)) {
      setPasted(initialAddress);
      setManualOwner(initialAddress);
    }
  }, [initialAddress]);

  function onConnect() {
    setError(null);
    const phantom = wallets.find((item) => item.adapter.name === "Phantom");
    const undetected =
      !phantom ||
      phantom.readyState === WalletReadyState.NotDetected ||
      phantom.readyState === WalletReadyState.Unsupported;
    if (undetected) {
      setError("Phantom isn't installed in this browser. Install it, or paste a wallet address below.");
      return;
    }
    if (wallet?.adapter.name !== "Phantom") {
      pending.current = true;
      select(phantom.adapter.name as WalletName);
      return;
    }
    connect().catch((err: unknown) => {
      setError(err instanceof Error ? friendlyWalletError(err.message) : "Phantom didn't connect. You can paste a wallet address instead.");
    });
  }

  function scanPasted(event: FormEvent) {
    event.preventDefault();
    if (!isPubkey(pasted.trim())) {
      setError("That doesn't look like a Solana wallet address.");
      return;
    }
    setError(null);
    setManualOwner(pasted.trim());
  }

  const holdings = scan?.holdings ?? [];
  const fx = scan?.fx ?? { usd: 1, eur: 0.92, sek: 10.5 };
  const counts = holdings.reduce(
    (total, row) => {
      total[row.verdict] += 1;
      return total;
    },
    { green: 0, yellow: 0, red: 0 },
  );

  return (
    <main className="mx-auto w-full max-w-3xl px-5 py-8">
      <p className="text-sm font-medium tracking-wide text-spot uppercase">Optional</p>
      <h1 className="mt-2 font-serif text-4xl font-semibold tracking-tight sm:text-5xl">Scan my wallet</h1>
      <p className="mt-3 max-w-xl text-lg leading-snug text-muted">
        Connect Phantom to see a quick safety read on the tokens you already hold. We never ask you to approve a
        transaction or spend anything.
      </p>

      {!ready || !connected ? (
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onConnect}
            disabled={!ready || connecting}
            className="btn-glow min-h-12 rounded-full px-5 font-semibold disabled:opacity-60"
          >
            {connecting ? "Opening Phantom…" : "Connect Phantom"}
          </button>
          <a href="https://phantom.com/download" className="inline-flex min-h-11 items-center text-sm font-medium text-ink underline decoration-line underline-offset-4">
            Install Phantom
          </a>
        </div>
      ) : (
        <div className="mt-6 flex flex-wrap items-center gap-3 text-sm">
          <p>
            Connected <span className="font-medium">{short(publicKey?.toBase58() || "")}</span>
          </p>
          <button type="button" onClick={() => disconnect().catch(() => undefined)} className="underline">
            Disconnect
          </button>
        </div>
      )}

      {!connected ? (
        <form onSubmit={scanPasted} className="mt-6 max-w-xl">
          <label htmlFor="wallet-address" className="text-sm font-medium">
            Or paste a wallet address
          </label>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <input
              id="wallet-address"
              value={pasted}
              onChange={(event) => setPasted(event.target.value)}
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              placeholder="Solana wallet address"
              className="h-14 min-w-0 flex-1 rounded-2xl border border-white/15 bg-white/10 px-4 font-mono text-base text-ink placeholder:text-white/55"
            />
            <button type="submit" className="btn-glow inline-flex h-14 items-center justify-center rounded-2xl px-5 font-semibold">
              Scan address
            </button>
          </div>
        </form>
      ) : null}

      {error ? (
        <p role="alert" className="mt-4 rounded-2xl bg-risk-bg px-4 py-3 text-sm text-risk">
          {error}
        </p>
      ) : null}

      {loading ? (
        <div className="mt-8" aria-busy="true">
          <p className="text-muted">Reading the tokens in this wallet…</p>
          <div className="mt-3 space-y-2">
            <div className="skeleton h-20 w-full" />
            <div className="skeleton h-20 w-full" />
            <div className="skeleton h-20 w-full" />
          </div>
        </div>
      ) : null}

      {!loading && (connected || manualOwner) && scan?.ok ? (
        <section className="mt-8" aria-live="polite">
          <h2 className="font-serif text-2xl font-semibold">
            {counts.red} high risk · {counts.yellow} be careful · {counts.green} look okay
          </h2>
          <p className="mt-2 text-sm text-muted">
            Quick look only. Open a token for the full check, including who holds the supply.
            {scan.tookMs ? ` Read in ${(scan.tookMs / 1000).toFixed(1)}s.` : ""}
          </p>
          {!scan.coingecko ? (
            <p className="mt-2 text-sm text-muted">Values are missing because the server has no CoinGecko key. Verdicts still use the blockchain.</p>
          ) : null}
          {holdings.length === 0 ? (
            <p className="mt-6 rounded-2xl bg-card px-4 py-5">No regular tokens showed up. Collectibles and empty balances are hidden.</p>
          ) : (
            <ul className="mt-4 flex flex-col gap-2">
              {holdings.map((row) => (
                <li key={row.mint}>
                  <Link
                    href={`/check/${row.mint}`}
                    className="flex items-center gap-3 rounded-2xl border border-line bg-card px-3 py-3 hover:border-ink"
                  >
                    {row.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={row.imageUrl} alt="" width={40} height={40} className="h-10 w-10 rounded-xl object-cover" />
                    ) : (
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-paper font-semibold">
                        {(row.symbol || "?").slice(0, 1)}
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{row.symbol || "Unknown token"}</span>
                      <span className="block text-sm text-muted">
                        {formatBalance(row.uiAmount)}
                        {row.valueUsd != null ? ` · ${formatMoney(row.valueUsd, currency, fx)}` : " · price unknown"}
                      </span>
                    </span>
                    <span className={`rounded-full px-3 py-1 text-sm font-semibold ${PILL[row.verdict]}`}>{LABEL[row.verdict]}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {scan.hidden ? (
            <p className="mt-3 text-sm text-muted">Hid {scan.hidden} collectibles, dust, or extra tokens so this stays readable.</p>
          ) : null}
        </section>
      ) : null}
    </main>
  );
}

function short(value: string) {
  if (value.length < 10) return value;
  return `${value.slice(0, 4)}…${value.slice(-4)}`;
}

function friendlyWalletError(message: string) {
  if (/rejected|declined|closed/i.test(message)) return "The connection was cancelled. You can try again when you want.";
  if (/not found|install/i.test(message)) return "Phantom didn't open. Install it from phantom.com and refresh.";
  return "Phantom didn't connect. You can still check a token from the home page.";
}
