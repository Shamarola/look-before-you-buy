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
import { Connection, PublicKey, type AccountInfo } from "@solana/web3.js";
import {
  HolderRpcError,
  loadHolderFacts,
  type HolderCaller,
} from "./holder-rpc";
import { readJsonLimited } from "./limited-fetch";
import { EMPTY_EXTENSIONS, type ExtensionFacts, type OnchainFacts } from "./types";

const ZERO = PublicKey.default.toBase58();

export function rpcUrl(): string {
  return process.env.SOLANA_RPC_URL?.trim() || "https://api.mainnet-beta.solana.com";
}

const RPC_TIMEOUT_MS = 4_000;

function rpcFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const timeout = AbortSignal.timeout(RPC_TIMEOUT_MS);
  const signal = init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
  return fetch(input, { ...init, signal });
}

export function getConnection(): Connection {
  return new Connection(rpcUrl(), {
    commitment: "confirmed",
    disableRetryOnRateLimit: true,
    fetch: rpcFetch,
  });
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

  facts.holders = await readHoldersResilient(connection, mint, unpacked.supply);
  return facts;
}

function holderCaller(url: string): HolderCaller {
  return async (method, params, timeoutMs) => {
    const started = Date.now();
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      const durationMs = Date.now() - started;
      let body: { result?: unknown; error?: { code?: number; message?: string } } | null = null;
      try {
        body = (await readJsonLimited(response, 750_000)) as { result?: unknown; error?: { code?: number; message?: string } };
      } catch {
        throw new HolderRpcError({
          method,
          httpStatus: response.status,
          code: null,
          rpcMessage: "unreadable body",
          timedOut: false,
          durationMs,
        });
      }
      if (!response.ok || body?.error) {
        throw new HolderRpcError({
          method,
          httpStatus: response.status,
          code: typeof body?.error?.code === "number" ? body.error.code : null,
          rpcMessage: body?.error?.message || "http error",
          timedOut: false,
          durationMs,
        });
      }
      return body.result;
    } catch (error) {
      if (error instanceof HolderRpcError) throw error;
      const raw = error instanceof Error ? error.message : "rpc error";
      const timedOut = error instanceof Error && /abort|timeout/i.test(`${error.name} ${error.message}`);
      throw new HolderRpcError({
        method,
        httpStatus: null,
        code: null,
        rpcMessage: raw,
        timedOut,
        durationMs: Date.now() - started,
      });
    }
  };
}

async function readHoldersResilient(_primary: Connection, mint: PublicKey, supply: bigint) {
  return loadHolderFacts(holderCaller(rpcUrl()), mint.toBase58(), supply);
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
