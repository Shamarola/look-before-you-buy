import { describe, expect, it } from "vitest";
import {
  EMPTY_HOLDER_CACHE_MS,
  FULL_ONCHAIN_CACHE_MS,
  HolderRpcError,
  RETRY_BACKOFF_MAX_MS,
  RETRY_BACKOFF_MIN_MS,
  holderRetryDelayMs,
  holderRpcLogLine,
  isRetryableHolderError,
  loadHolderFacts,
  onchainCacheTtlMs,
  sanitizeRpcLogMessage,
  type HolderCaller,
} from "./holder-rpc";

const MINT = "Mint11111111111111111111111111111111111111";
const ACCOUNT = "Acct11111111111111111111111111111111111111";
const OWNER = "Ownr11111111111111111111111111111111111111";

function timeoutError(): HolderRpcError {
  return new HolderRpcError({
    method: "getTokenLargestAccounts",
    httpStatus: null,
    code: null,
    rpcMessage: "The operation was aborted",
    timedOut: true,
    durationMs: 8000,
  });
}

function overloadedError(): HolderRpcError {
  return new HolderRpcError({
    method: "getTokenLargestAccounts",
    httpStatus: 200,
    code: -32603,
    rpcMessage: "account index service overloaded, please try again.",
    timedOut: false,
    durationMs: 120,
  });
}

const noWait = async () => undefined;

function largestOk() {
  return { value: [{ address: ACCOUNT, amount: "250" }] };
}

function ownersOk() {
  return { value: [{ data: { parsed: { info: { owner: OWNER } } } }] };
}

describe("loadHolderFacts", () => {
  it("retries a timeout once and then uses the successful largest-account read", async () => {
    const calls: string[] = [];
    let largestTries = 0;
    const call: HolderCaller = async (method) => {
      calls.push(method);
      if (method === "getTokenLargestAccounts") {
        largestTries += 1;
        if (largestTries === 1) throw timeoutError();
        return largestOk();
      }
      return ownersOk();
    };
    const holders = await loadHolderFacts(call, MINT, BigInt(1000), () => undefined, noWait);
    expect(largestTries).toBe(2);
    expect(calls.filter((method) => method === "getTokenLargestAccounts")).toHaveLength(2);
    expect(holders).toEqual([{ owner: OWNER, pct: 25, isBurn: false }]);
  });

  it("retries JSON-RPC -32603 once after a short backoff, then keeps the successful read", async () => {
    const delays: number[] = [];
    const logged: number[] = [];
    let largestTries = 0;
    const call: HolderCaller = async (method) => {
      if (method === "getTokenLargestAccounts") {
        largestTries += 1;
        if (largestTries === 1) throw overloadedError();
        return largestOk();
      }
      return ownersOk();
    };
    const holders = await loadHolderFacts(
      call,
      MINT,
      BigInt(1000),
      (entry) => logged.push(entry.code ?? 0),
      async (ms) => {
        delays.push(ms);
      },
      () => 0.5,
    );
    expect(largestTries).toBe(2);
    expect(delays).toEqual([holderRetryDelayMs(() => 0.5)]);
    expect(delays[0]).toBeGreaterThanOrEqual(RETRY_BACKOFF_MIN_MS);
    expect(delays[0]).toBeLessThanOrEqual(RETRY_BACKOFF_MAX_MS);
    expect(logged).toEqual([-32603]);
    expect(holders).toEqual([{ owner: OWNER, pct: 25, isBurn: false }]);
    expect(isRetryableHolderError(overloadedError())).toBe(true);
  });

  it("returns an empty list after a second -32603 so the result is not a thrown failure", async () => {
    let calls = 0;
    const call: HolderCaller = async () => {
      calls += 1;
      throw overloadedError();
    };
    const holders = await loadHolderFacts(call, MINT, BigInt(1000), () => undefined, noWait);
    expect(calls).toBe(2);
    expect(holders).toEqual([]);
  });

  it("does not retry a hard JSON-RPC error from the provider", async () => {
    let calls = 0;
    const call: HolderCaller = async () => {
      calls += 1;
      throw new HolderRpcError({
        method: "getTokenLargestAccounts",
        httpStatus: 200,
        code: -32010,
        rpcMessage: "Request is too heavy for getTokenLargestAccounts",
        timedOut: false,
        durationMs: 56,
      });
    };
    const holders = await loadHolderFacts(call, MINT, BigInt(1000), () => undefined, noWait);
    expect(calls).toBe(1);
    expect(holders).toEqual([]);
    expect(isRetryableHolderError(new HolderRpcError({
      method: "getTokenLargestAccounts",
      httpStatus: 429,
      code: null,
      rpcMessage: "429 Too Many Requests",
      timedOut: false,
      durationMs: 20,
    }))).toBe(true);
  });

  it("keeps percentages when the owner lookup fails", async () => {
    const call: HolderCaller = async (method) => {
      if (method === "getTokenLargestAccounts") return largestOk();
      throw new HolderRpcError({
        method: "getMultipleAccounts",
        httpStatus: null,
        code: null,
        rpcMessage: "The operation was aborted",
        timedOut: true,
        durationMs: 4000,
      });
    };
    const holders = await loadHolderFacts(call, MINT, BigInt(1000), () => undefined);
    expect(holders).toEqual([{ owner: ACCOUNT, pct: 25, isBurn: false }]);
  });
});

describe("holder cache and logs", () => {
  it("caches an empty holder list only briefly", () => {
    expect(onchainCacheTtlMs([])).toBe(EMPTY_HOLDER_CACHE_MS);
    expect(onchainCacheTtlMs([{ owner: OWNER, pct: 1, isBurn: false }])).toBe(FULL_ONCHAIN_CACHE_MS);
    expect(EMPTY_HOLDER_CACHE_MS).toBeLessThan(FULL_ONCHAIN_CACHE_MS);
  });

  it("logs method, status, code, and duration without the RPC URL or key", () => {
    const line = holderRpcLogLine({
      method: "getTokenLargestAccounts",
      httpStatus: 200,
      code: -32010,
      message: "failed https://mainnet.helius-rpc.com/?api-key=supersecret too heavy",
      ms: 56,
    });
    expect(line).toContain("getTokenLargestAccounts");
    expect(line).toContain("-32010");
    expect(line).toContain("56");
    expect(line).not.toContain("helius");
    expect(line).not.toContain("supersecret");
    expect(sanitizeRpcLogMessage("token=abc123")).toBe("token=[redacted]");
  });
});
