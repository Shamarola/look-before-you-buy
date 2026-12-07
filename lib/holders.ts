import type { HolderFact } from "./types";

export type HolderRole = "wallet" | "burn" | "pool";

export type HolderRow = {
  owner: string;
  pct: number;
  role: HolderRole;
  /** Upstream label, such as an exchange or pool name. Empty when we only know the address. */
  label: string | null;
};

/** Share of supply, held by wallets, that counts as concentrated. */
export const TOP10_WALLET_WARN = 70;

const POOL_LABEL = /\b(pool|liquidity|amm|raydium|orca|meteora|lp)\b/i;

export function holderRole(holder: HolderFact, poolAddresses: ReadonlySet<string>): HolderRole {
  if (holder.isBurn) return "burn";
  if (poolAddresses.has(holder.owner)) return "pool";
  if (holder.label && POOL_LABEL.test(holder.label)) return "pool";
  return "wallet";
}

function holderLabel(holder: HolderFact): string | null {
  const label = holder.label?.trim();
  return label ? label : null;
}

export type HolderSource = "chain" | "coingecko";

/** Prefer on-chain largest accounts. Use CoinGecko top holders only when that list is empty. */
export function resolveHolders(
  onchain: { holders?: HolderFact[] | null } | null | undefined,
  market: { topHolders?: HolderFact[] | null } | null | undefined,
): { holders: HolderFact[]; source: HolderSource | null } {
  const chain = (onchain?.holders ?? []).filter((holder) => holder.pct > 0);
  if (chain.length > 0) return { holders: chain, source: "chain" };
  const coingecko = (market?.topHolders ?? []).filter((holder) => holder.pct > 0);
  if (coingecko.length > 0) return { holders: coingecko, source: "coingecko" };
  return { holders: [], source: null };
}

export function summarizeHolders(holders: HolderFact[], poolAddresses: readonly string[] = []) {
  const pools = new Set(poolAddresses);
  const ranked = holders
    .filter((holder) => holder.pct > 0)
    .map((holder) => {
      const role = holderRole(holder, pools);
      return { owner: holder.owner, pct: holder.pct, role, label: holderLabel(holder) };
    })
    .sort((a, b) => b.pct - a.pct);
  const display = ranked.slice(0, 10);
  const wallets = ranked.filter((row) => row.role === "wallet").slice(0, 10);
  const walletPct = wallets.reduce((total, row) => total + row.pct, 0);
  return { display, wallets, walletPct, walletCount: wallets.length };
}
