import type { HolderFact } from "./types";

export const LARGEST_TIMEOUT_MS = 8_000;
export const OWNER_TIMEOUT_MS = 4_000;
export const EMPTY_HOLDER_CACHE_MS = 10_000;
export const FULL_ONCHAIN_CACHE_MS = 90_000;
export const RETRY_BACKOFF_MIN_MS = 300;
export const RETRY_BACKOFF_MAX_MS = 800;

/** Two largest-account attempts, including backoff, stay inside this window. */
const HOLDER_BUDGET_MS = LARGEST_TIMEOUT_MS * 2;
const MIN_ATTEMPT_MS = 250;

const BURN_OWNERS = new Set([
  "1nc1nerator11111111111111111111111111111111",
  "11111111111111111111111111111111",
]);

export class HolderRpcError extends Error {
  readonly method: string;
  readonly httpStatus: number | null;
  readonly code: number | null;
  readonly rpcMessage: string;
  readonly timedOut: boolean;
  readonly durationMs: number;

  constructor(fields: {
    method: string;
    httpStatus: number | null;
    code: number | null;
    rpcMessage: string;
    timedOut: boolean;
    durationMs: number;
  }) {
    super("holder rpc");
    this.name = "HolderRpcError";
    this.method = fields.method;
    this.httpStatus = fields.httpStatus;
    this.code = fields.code;
    this.rpcMessage = fields.rpcMessage;
    this.timedOut = fields.timedOut;
    this.durationMs = fields.durationMs;
  }
}

export type HolderCaller = (method: string, params: unknown, timeoutMs: number) => Promise<unknown>;

export function sanitizeRpcLogMessage(message: string): string {
  return message
    .replace(/https?:\/\/\S+/gi, "[url]")
    .replace(/([?&](?:api[-_]?key|token|key)=)[^&\s]+/gi, "$1[redacted]")
    .replace(/\b(api[-_]?key|token)\b\s*[:=]\s*\S+/gi, "$1=[redacted]")
    .slice(0, 180);
}

export function holderRpcLogLine(entry: {
  method: string;
  httpStatus: number | null;
  code: number | null;
  message: string | null;
  ms: number;
}): string {
  return JSON.stringify({
    scope: "holder-rpc",
    method: entry.method,
    httpStatus: entry.httpStatus,
    code: entry.code,
    message: entry.message ? sanitizeRpcLogMessage(entry.message) : null,
    ms: entry.ms,
  });
}

export function logHolderRpc(entry: {
  method: string;
  httpStatus: number | null;
  code: number | null;
  message: string | null;
  ms: number;
}) {
  console.info(holderRpcLogLine(entry));
}

/** Timeouts, rate limits, and a transient internal error are worth one more try. A hard provider error is not. */
export function isRetryableHolderError(error: HolderRpcError): boolean {
  if (error.timedOut) return true;
  if (error.httpStatus === 429 || error.httpStatus === 502 || error.httpStatus === 503 || error.httpStatus === 504) return true;
  if (error.code === -32005 || error.code === -32603) return true;
  return /429|too many requests|rate limit/i.test(error.rpcMessage);
}

/** 300–800ms, inclusive, so a retry is not immediate and not a long wait. */
export function holderRetryDelayMs(random: () => number = Math.random): number {
  const span = RETRY_BACKOFF_MAX_MS - RETRY_BACKOFF_MIN_MS;
  return RETRY_BACKOFF_MIN_MS + Math.floor(random() * (span + 1));
}

export function onchainCacheTtlMs(holders: { length: number } | null | undefined): number {
  return holders && holders.length > 0 ? FULL_ONCHAIN_CACHE_MS : EMPTY_HOLDER_CACHE_MS;
}

function asHolderError(error: unknown, method: string): HolderRpcError {
  if (error instanceof HolderRpcError) return error;
  const raw = error instanceof Error ? error.message : "rpc error";
  const timedOut = error instanceof Error && /abort|timeout/i.test(`${error.name} ${error.message}`);
  return new HolderRpcError({
    method,
    httpStatus: null,
    code: null,
    rpcMessage: raw,
    timedOut,
    durationMs: 0,
  });
}

function parseLargest(result: unknown): { address: string; amount: string }[] {
  const value = (result as { value?: { address?: string; amount?: string }[] } | null)?.value;
  if (!Array.isArray(value)) return [];
  return value
    .filter((row) => typeof row?.address === "string" && typeof row?.amount === "string" && row.address && row.amount)
    .map((row) => ({ address: row.address as string, amount: row.amount as string }));
}

function parseOwners(result: unknown): Map<number, string> {
  const value = (result as { value?: ({ data?: { parsed?: { info?: { owner?: string } } } } | null)[] } | null)?.value;
  const owners = new Map<number, string>();
  if (!Array.isArray(value)) return owners;
  value.forEach((account, index) => {
    const owner = account?.data?.parsed?.info?.owner;
    if (typeof owner === "string" && owner) owners.set(index, owner);
  });
  return owners;
}

function toHolders(rows: { address: string; amount: string }[], owners: Map<number, string>, supply: bigint): HolderFact[] {
  const byOwner = new Map<string, bigint>();
  rows.forEach((row, index) => {
    let amount = BigInt(0);
    try {
      amount = BigInt(row.amount);
    } catch {
      return;
    }
    const owner = owners.get(index) ?? row.address;
    byOwner.set(owner, (byOwner.get(owner) ?? BigInt(0)) + amount);
  });
  const holders: HolderFact[] = [];
  for (const [owner, amount] of byOwner) {
    holders.push({
      owner,
      pct: Number((amount * BigInt(10000)) / supply) / 100,
      isBurn: BURN_OWNERS.has(owner),
    });
  }
  holders.sort((a, b) => b.pct - a.pct);
  return holders.slice(0, 10);
}

/**
 * Largest accounts first, one batched owner lookup after.
 * A timeout, 429, or JSON-RPC -32603 is retried once after a short jittered backoff,
 * and the second call only starts when it still fits in the two-attempt budget.
 * A hard provider error such as "too heavy" is logged and returned empty so CoinGecko can fill in.
 * If the owner lookup fails, the token-account address is used so the percentages are kept.
 */
export async function loadHolderFacts(
  call: HolderCaller,
  mint: string,
  supply: bigint,
  log: (entry: { method: string; httpStatus: number | null; code: number | null; message: string | null; ms: number }) => void = logHolderRpc,
  sleep: (ms: number) => Promise<void> = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  random: () => number = Math.random,
): Promise<HolderFact[]> {
  if (supply <= BigInt(0)) return [];
  const started = Date.now();
  const remaining = () => HOLDER_BUDGET_MS - (Date.now() - started);
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const timeout = Math.min(LARGEST_TIMEOUT_MS, remaining());
    if (timeout < MIN_ATTEMPT_MS) return [];
    try {
      const largest = await call("getTokenLargestAccounts", [mint], timeout);
      const rows = parseLargest(largest).slice(0, 20);
      if (rows.length === 0) return [];
      let owners = new Map<number, string>();
      try {
        const accounts = await call(
          "getMultipleAccounts",
          [rows.map((row) => row.address), { encoding: "jsonParsed" }],
          OWNER_TIMEOUT_MS,
        );
        owners = parseOwners(accounts);
      } catch (error) {
        const info = asHolderError(error, "getMultipleAccounts");
        log({
          method: "getMultipleAccounts",
          httpStatus: info.httpStatus,
          code: info.code,
          message: info.rpcMessage,
          ms: info.durationMs,
        });
      }
      return toHolders(rows, owners, supply);
    } catch (error) {
      const info = asHolderError(error, "getTokenLargestAccounts");
      log({
        method: info.method,
        httpStatus: info.httpStatus,
        code: info.code,
        message: info.rpcMessage,
        ms: info.durationMs,
      });
      if (attempt === 0 && isRetryableHolderError(info)) {
        const delay = holderRetryDelayMs(random);
        if (remaining() < delay + MIN_ATTEMPT_MS) return [];
        await sleep(delay);
        continue;
      }
      return [];
    }
  }
  return [];
}
