import {
  AccountState,
  getDefaultAccountState,
  getInterestBearingMintConfigState,
  getMintCloseAuthority,
  getNonTransferable,
  getPausableConfig,
  getPermanentDelegate,
  getTransferFeeConfig,
  getTransferHook,
  TOKEN_2022_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
  unpackMint,
} from "@solana/spl-token";
import { Connection, PublicKey, type AccountInfo, type ParsedAccountData } from "@solana/web3.js";
import { EMPTY_EXTENSIONS, type ExtensionFacts, type HolderFact, type OnchainFacts } from "./types";

const BURN_OWNERS = new Set([
  "1nc1nerator11111111111111111111111111111111",
  "11111111111111111111111111111111",
]);

const ZERO = PublicKey.default.toBase58();

export function rpcUrl(): string {
  return process.env.SOLANA_RPC_URL?.trim() || "https://api.mainnet-beta.solana.com";
}

export function getConnection(): Connection {
  return new Connection(rpcUrl(), { commitment: "confirmed", disableRetryOnRateLimit: true });
}

function keyOrNull(key: PublicKey | null | undefined): string | null {
  if (!key) return null;
  const value = key.toBase58();
  return value === ZERO ? null : value;
}

function extensionsOf(mint: ReturnType<typeof unpackMint>): ExtensionFacts {
  const extensions: ExtensionFacts = { ...EMPTY_EXTENSIONS };
  try {
    const fee = getTransferFeeConfig(mint);
    if (fee) {
      const bps = Number(fee.newerTransferFee?.transferFeeBasisPoints ?? fee.olderTransferFee?.transferFeeBasisPoints ?? 0);
      extensions.transferFeeBps = Number.isFinite(bps) ? bps : null;
    }
  } catch {
    /* extension absent or undecodable */
  }
  try {
    extensions.permanentDelegate = keyOrNull(getPermanentDelegate(mint)?.delegate) != null;
  } catch {
    extensions.permanentDelegate = false;
  }
  try {
    extensions.nonTransferable = getNonTransferable(mint) != null;
  } catch {
    extensions.nonTransferable = false;
  }
  try {
    extensions.transferHook = keyOrNull(getTransferHook(mint)?.programId) != null;
  } catch {
    extensions.transferHook = false;
  }
  try {
    extensions.defaultFrozen = getDefaultAccountState(mint)?.state === AccountState.Frozen;
  } catch {
    extensions.defaultFrozen = false;
  }
  try {
    extensions.pausable = getPausableConfig(mint) != null;
  } catch {
    extensions.pausable = false;
  }
  try {
    extensions.interestBearing = getInterestBearingMintConfigState(mint) != null;
  } catch {
    extensions.interestBearing = false;
  }
  try {
    extensions.mintCloseAuthority = keyOrNull(getMintCloseAuthority(mint)?.closeAuthority) != null;
  } catch {
    extensions.mintCloseAuthority = false;
  }
  return extensions;
}

function emptyFacts(partial: Partial<OnchainFacts>): OnchainFacts {
  return {
    found: false,
    isMint: false,
    program: null,
    decimals: null,
    supplyRaw: null,
    mintAuthority: null,
    freezeAuthority: null,
    extensions: { ...EMPTY_EXTENSIONS },
    holders: [],
    ...partial,
  };
}

export async function readMint(connection: Connection, mintAddress: string): Promise<OnchainFacts> {
  const mint = new PublicKey(mintAddress);
  const info = await connection.getAccountInfo(mint);
  if (!info) return emptyFacts({ found: false });

  const owner = info.owner.toBase58();
  const isClassic = owner === TOKEN_PROGRAM_ID.toBase58();
  const is2022 = owner === TOKEN_2022_PROGRAM_ID.toBase58();
  if (!isClassic && !is2022) {
    return emptyFacts({ found: true, isMint: false, program: "other" });
  }

  const programId = is2022 ? TOKEN_2022_PROGRAM_ID : TOKEN_PROGRAM_ID;
  const unpacked = unpackMint(mint, info, programId);
  const facts = emptyFacts({
    found: true,
    isMint: true,
    program: is2022 ? "token2022" : "spl",
    decimals: unpacked.decimals,
    supplyRaw: unpacked.supply.toString(),
    mintAuthority: keyOrNull(unpacked.mintAuthority),
    freezeAuthority: keyOrNull(unpacked.freezeAuthority),
    extensions: extensionsOf(unpacked),
  });

  try {
    facts.holders = await readHolders(connection, mint, unpacked.supply);
  } catch {
    facts.holders = [];
  }
  return facts;
}

async function readHolders(connection: Connection, mint: PublicKey, supply: bigint): Promise<HolderFact[]> {
  if (supply <= BigInt(0)) return [];
  const largest = await connection.getTokenLargestAccounts(mint);
  const rows = largest.value.slice(0, 20);
  if (rows.length === 0) return [];
  const parsed = await connection.getMultipleParsedAccounts(rows.map((row) => row.address));
  const byOwner = new Map<string, bigint>();

  rows.forEach((row, index) => {
    const account = parsed.value[index];
    const owner = account ? ownerFromAccount(account) : null;
    if (!owner) return;
    const amount = BigInt(row.amount);
    byOwner.set(owner, (byOwner.get(owner) ?? BigInt(0)) + amount);
  });

  const holders: HolderFact[] = [];
  for (const [owner, amount] of byOwner) {
    const pct = Number((amount * BigInt(10000)) / supply) / 100;
    holders.push({ owner, pct, isBurn: BURN_OWNERS.has(owner) });
  }
  holders.sort((a, b) => b.pct - a.pct);
  return holders.slice(0, 10);
}

function ownerFromAccount(info: AccountInfo<Buffer | ParsedAccountData>): string | null {
  const data = info.data;
  if (typeof data === "object" && data && "parsed" in data) {
    const parsed = data.parsed as { info?: { owner?: string } };
    return typeof parsed.info?.owner === "string" ? parsed.info.owner : null;
  }
  if (Buffer.isBuffer(data) && data.length >= 64) {
    return new PublicKey(data.subarray(32, 64)).toBase58();
  }
  return null;
}

export type WalletDraft = {
  mint: string;
  rawAmount: string;
  decimals: number;
  uiAmount: number;
  onchain: OnchainFacts;
};

export async function scanWallet(connection: Connection, ownerAddress: string): Promise<{
  holdings: WalletDraft[];
  hidden: number;
}> {
  const owner = new PublicKey(ownerAddress);
  const [classic, token2022] = await Promise.all([
    connection.getParsedTokenAccountsByOwner(owner, { programId: TOKEN_PROGRAM_ID }),
    connection.getParsedTokenAccountsByOwner(owner, { programId: TOKEN_2022_PROGRAM_ID }),
  ]);

  const grouped = new Map<string, { raw: bigint; decimals: number; program: "spl" | "token2022" }>();
  const accounts = [
    ...classic.value.map((row) => ({ row, program: "spl" as const })),
    ...token2022.value.map((row) => ({ row, program: "token2022" as const })),
  ];

  let nftCount = 0;
  for (const { row, program } of accounts) {
    const parsed = row.account.data.parsed as { info?: { mint?: string; tokenAmount?: { amount?: string; decimals?: number } } };
    const mint = parsed.info?.mint;
    const amount = parsed.info?.tokenAmount?.amount;
    const decimals = parsed.info?.tokenAmount?.decimals;
    if (!mint || amount == null || decimals == null) continue;
    const raw = BigInt(amount);
    if (raw <= BigInt(0)) continue;
    if (decimals === 0) {
      nftCount += 1;
      continue;
    }
    const current = grouped.get(mint);
    if (current) current.raw += raw;
    else grouped.set(mint, { raw, decimals, program });
  }

  const drafts = [...grouped.entries()].map(([mint, row]) => {
    const uiAmount = uiFromRaw(row.raw, row.decimals);
    return { mint, ...row, uiAmount };
  });
  const dust = drafts.filter((row) => row.uiAmount < 0.000001);
  const sized = drafts.filter((row) => row.uiAmount >= 0.000001).sort((a, b) => b.uiAmount - a.uiAmount);
  const kept = sized.slice(0, 24);
  const hidden = nftCount + dust.length + Math.max(0, sized.length - kept.length);
  if (kept.length === 0) return { holdings: [], hidden };

  const infos = await connection.getMultipleAccountsInfo(kept.map((row) => new PublicKey(row.mint)));
  const holdings: WalletDraft[] = kept.map((row, index) => {
    const info = infos[index];
    const onchain = factsFromMintAccount(row.mint, info, row.program);
    if (onchain.decimals == null) onchain.decimals = row.decimals;
    return {
      mint: row.mint,
      rawAmount: row.raw.toString(),
      decimals: onchain.decimals ?? row.decimals,
      uiAmount: row.uiAmount,
      onchain,
    };
  });
  return { holdings, hidden };
}

function factsFromMintAccount(mintAddress: string, info: AccountInfo<Buffer> | null, fallback: "spl" | "token2022"): OnchainFacts {
  if (!info) {
    return emptyFacts({ found: false, program: fallback, isMint: false });
  }
  const owner = info.owner.toBase58();
  const is2022 = owner === TOKEN_2022_PROGRAM_ID.toBase58();
  const isClassic = owner === TOKEN_PROGRAM_ID.toBase58();
  if (!is2022 && !isClassic) return emptyFacts({ found: true, isMint: false, program: "other" });
  try {
    const unpacked = unpackMint(new PublicKey(mintAddress), info, is2022 ? TOKEN_2022_PROGRAM_ID : TOKEN_PROGRAM_ID);
    return emptyFacts({
      found: true,
      isMint: true,
      program: is2022 ? "token2022" : "spl",
      decimals: unpacked.decimals,
      supplyRaw: unpacked.supply.toString(),
      mintAuthority: keyOrNull(unpacked.mintAuthority),
      freezeAuthority: keyOrNull(unpacked.freezeAuthority),
      extensions: extensionsOf(unpacked),
      holders: [],
    });
  } catch {
    return emptyFacts({ found: true, isMint: false, program: fallback });
  }
}

function uiFromRaw(raw: bigint, decimals: number): number {
  const base = BigInt(10) ** BigInt(decimals);
  const whole = raw / base;
  const frac = raw % base;
  return Number(whole) + Number(frac) / Number(base);
}
