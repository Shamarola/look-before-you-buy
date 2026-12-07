import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { allowRequest, RATE_LIMIT_MESSAGE } from "./http";
import { sanitizeTokenText } from "./sanitize";

const ROOT = process.cwd();
const SOURCE_DIRS = ["app", "components", "lib"];

function sourceFiles(dir: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      if (entry === "node_modules" || entry === ".next") continue;
      found.push(...sourceFiles(full));
      continue;
    }
    if (/\.(ts|tsx|js|jsx)$/.test(entry)) found.push(full);
  }
  return found;
}

function files(): string[] {
  return SOURCE_DIRS.flatMap((dir) => sourceFiles(path.join(ROOT, dir))).filter((file) => !file.endsWith(".test.ts"));
}

function resolveImport(fromFile: string, spec: string): string | null {
  const base = spec.startsWith("@/")
    ? path.join(ROOT, spec.slice(2))
    : spec.startsWith(".")
      ? path.resolve(path.dirname(fromFile), spec)
      : null;
  if (!base) return null;
  const candidates = [base, `${base}.ts`, `${base}.tsx`, path.join(base, "index.ts"), path.join(base, "index.tsx")];
  return candidates.find((candidate) => {
    try {
      return statSync(candidate).isFile();
    } catch {
      return false;
    }
  }) ?? null;
}

function clientGraph(): Set<string> {
  const seen = new Set<string>();
  const queue = files().filter((file) => {
    const source = readFileSync(file, "utf8");
    return source.startsWith('"use client"') || source.startsWith("'use client'") || source.includes('\n"use client"') || source.includes("\n'use client'");
  });
  while (queue.length > 0) {
    const file = queue.pop();
    if (!file || seen.has(file)) continue;
    seen.add(file);
    const source = readFileSync(file, "utf8");
    for (const match of source.matchAll(/from\s+["']([^"']+)["']/g)) {
      const resolved = resolveImport(file, match[1]);
      if (resolved) queue.push(resolved);
    }
  }
  return seen;
}

describe("server-only secrets", () => {
  it("keeps the CoinGecko key and server RPC URL out of client code", () => {
    const client = clientGraph();
    const offenders: string[] = [];
    for (const file of client) {
      const source = readFileSync(file, "utf8");
      if (/process\.env\.COINGECKO_API_KEY/.test(source) || /NEXT_PUBLIC_COINGECKO/.test(source)) offenders.push(file);
      if (/process\.env\.SOLANA_RPC_URL\b/.test(source)) offenders.push(file);
      const relative = path.relative(ROOT, file);
      if (relative === "lib/coingecko.ts" || relative === "lib/solana.ts" || relative === "lib/share-card.ts" || relative === "lib/market.ts") {
        offenders.push(file);
      }
    }
    expect(offenders).toEqual([]);

    const keyReads = files().filter((file) => /process\.env\.COINGECKO_API_KEY/.test(readFileSync(file, "utf8")));
    expect(keyReads.map((file) => path.relative(ROOT, file))).toEqual(["lib/coingecko.ts"]);
    const rpcReads = files().filter((file) => /process\.env\.SOLANA_RPC_URL\b/.test(readFileSync(file, "utf8")));
    expect(rpcReads.map((file) => path.relative(ROOT, file)).sort()).toEqual(["lib/solana.ts"]);
    expect(files().some((file) => readFileSync(file, "utf8").includes("NEXT_PUBLIC_SOLANA_RPC_URL"))).toBe(false);
    expect(files().some((file) => readFileSync(file, "utf8").includes("NEXT_PUBLIC_COINGECKO"))).toBe(false);
  });

  it("does not copy a server key into the client bundle", () => {
    const staticDir = path.join(ROOT, ".next", "static");
    try {
      statSync(staticDir);
    } catch {
      return;
    }
    const chunks = sourceFiles(staticDir).filter((file) => file.endsWith(".js"));
    const key = process.env.COINGECKO_API_KEY?.trim();
    const rpc = process.env.SOLANA_RPC_URL?.trim();
    const publicRpc = "https://api.mainnet-beta.solana.com";
    for (const file of chunks) {
      const source = readFileSync(file, "utf8");
      if (source.includes("COINGECKO_API_KEY") || source.includes("x-cg-pro-api-key") || source.includes("x-cg-demo-api-key")) {
        throw new Error(`client bundle mentions the CoinGecko key: ${path.relative(ROOT, file)}`);
      }
      if (key && key.length > 8 && source.includes(key)) {
        throw new Error(`client bundle contains the CoinGecko key value: ${path.relative(ROOT, file)}`);
      }
      if (rpc && rpc !== publicRpc && source.includes(rpc)) {
        throw new Error(`client bundle contains SOLANA_RPC_URL: ${path.relative(ROOT, file)}`);
      }
    }
  });
});

describe("sanitizeTokenText", () => {
  it("drops markup, controls, and bidirectionals", () => {
    expect(sanitizeTokenText("  <b>Moon</b>\u202e & bag\n")).toBe("bMoon/b bag");
    expect(sanitizeTokenText("ok")).toBe("ok");
    expect(sanitizeTokenText("   ")).toBeNull();
    expect(sanitizeTokenText("a".repeat(80), 8)).toBe("aaaaaaa…");
  });
});

describe("allowRequest", () => {
  it("limits one bucket per IP and returns the friendly message", async () => {
    const ip = `limit-${Date.now()}`;
    expect(await allowRequest(ip, 2, 60_000, "check")).toBe(true);
    expect(await allowRequest(ip, 2, 60_000, "check")).toBe(true);
    expect(await allowRequest(ip, 2, 60_000, "check")).toBe(false);
    expect(await allowRequest(ip, 2, 60_000, "og")).toBe(true);
    expect(RATE_LIMIT_MESSAGE).toMatch(/wait a minute/i);
  });
});
