import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { allowedApiMethod } from "./api-method";
import { rateLimitBackend } from "./http";
import { scrubMessage } from "./public-error";
import { clientIp } from "./http";
import { allowedImageUrl, fetchAllowedImage } from "./remote-image";
import { canonicalUrl } from "./canonical-url";
import { isBlockedHost, metadataHostAllowed } from "./safe-url";

describe("public errors", () => {
  it("replaces upstream URLs, keys, and stacks with a generic line", () => {
    const fallback = "Market data didn't load. Try again in a moment.";
    expect(scrubMessage("CoinGecko has no data for that address.", fallback)).toBe("CoinGecko has no data for that address.");
    expect(scrubMessage("https://mainnet.helius-rpc.com/?api-key=secret", fallback)).toBe(fallback);
    expect(scrubMessage("rpc failed at getAccountInfo:12", fallback)).toBe(fallback);
    expect(scrubMessage("header x-cg-pro-api-key rejected", fallback)).toBe(fallback);
  });

  it("does not return error details or the RPC URL from API routes", () => {
    const root = process.cwd();
    const routes = [
      "app/api/onchain/[mint]/route.ts",
      "app/api/market/[mint]/route.ts",
      "app/api/identity/[mint]/route.ts",
      "app/api/wallet/scan/route.ts",
      "app/api/health/route.ts",
      "app/check/[mint]/opengraph-image.tsx",
    ];
    for (const file of routes) {
      const source = readFileSync(path.join(root, file), "utf8");
      expect(source.includes("error.message")).toBe(false);
      expect(source.includes(".stack")).toBe(false);
      expect(source.includes("rpcUrl(")).toBe(false);
    }
    expect(readFileSync(path.join(root, "app/check/[mint]/opengraph-image.tsx"), "utf8")).not.toMatch(/\bfetch\s*\(/);
  });
});

describe("api methods", () => {
  it("allows GET and HEAD, and POST only for the wallet scan", () => {
    expect(allowedApiMethod("/api/onchain/abc", "GET")).toBe(true);
    expect(allowedApiMethod("/api/market/abc", "HEAD")).toBe(true);
    expect(allowedApiMethod("/api/onchain/abc", "POST")).toBe(false);
    expect(allowedApiMethod("/api/wallet/scan", "POST")).toBe(true);
    expect(allowedApiMethod("/api/wallet/scan/", "POST")).toBe(true);
    expect(allowedApiMethod("/api/wallet/scan", "PUT")).toBe(false);
  });
});

describe("remote images", () => {
  it("allows known image hosts and rejects private or non-image targets", async () => {
    expect(allowedImageUrl("https://coin-images.coingecko.com/coins/jup.png")).toBe(
      "https://coin-images.coingecko.com/coins/jup.png",
    );
    expect(allowedImageUrl("https://evil.example/logo.png")).toBeNull();
    expect(allowedImageUrl("https://127.0.0.1/logo.png")).toBeNull();
    expect(allowedImageUrl("http://coin-images.coingecko.com/a.png")).toBeNull();
    expect(isBlockedHost("169.254.169.254")).toBe(true);

    const lookup = (async () => [{ address: "1.1.1.1", family: 4 }]) as typeof import("node:dns/promises").lookup;
    const html = new Response("<html></html>", { status: 200, headers: { "content-type": "text/html" } });
    expect(await fetchAllowedImage("https://coin-images.coingecko.com/a.png", async () => html, lookup)).toBeNull();

    const png = new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { "content-type": "image/png" } });
    const bytes = await fetchAllowedImage("https://ipfs.io/ipfs/cid", async () => png, lookup);
    expect(bytes).toEqual(new Uint8Array([1, 2, 3]));
  });
});

describe("metadata fetch policy", () => {
  it("allowlists metadata gateways and ignores spoofed forwarded headers", () => {
    expect(metadataHostAllowed("ipfs.io")).toBe(true);
    expect(metadataHostAllowed("foo.arweave.net")).toBe(true);
    expect(metadataHostAllowed("cdn.example")).toBe(false);
    expect(metadataHostAllowed("127.0.0.1")).toBe(false);
    const spoofed = new Request("https://app.example", { headers: { "x-forwarded-for": "1.2.3.4" } });
    expect(clientIp(spoofed)).toBe("local");
    const vercel = new Request("https://app.example", {
      headers: { "x-forwarded-for": "1.2.3.4", "x-vercel-forwarded-for": "5.6.7.8", "x-sts-client-ip": "9.9.9.9" },
    });
    expect(clientIp(vercel)).toBe("9.9.9.9");
    const market = new URL("https://app.example/api/market/Mint?lookup=pool&cachebust=1");
    expect(canonicalUrl(market).search).toBe("?lookup=pool");
    const image = new URL("https://app.example/check/Mint/opengraph-image?foo=1");
    expect(canonicalUrl(image).search).toBe("");
  });
});

describe("rate limit backend", () => {
  it("stays in memory unless both Upstash variables are set", () => {
    const previousUrl = process.env.UPSTASH_REDIS_REST_URL;
    const previousToken = process.env.UPSTASH_REDIS_REST_TOKEN;
    try {
      delete process.env.UPSTASH_REDIS_REST_URL;
      delete process.env.UPSTASH_REDIS_REST_TOKEN;
      expect(rateLimitBackend()).toBe("memory");
      process.env.UPSTASH_REDIS_REST_URL = "https://example.upstash.io";
      process.env.UPSTASH_REDIS_REST_TOKEN = "token";
      expect(rateLimitBackend()).toBe("upstash");
    } finally {
      if (previousUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
      else process.env.UPSTASH_REDIS_REST_URL = previousUrl;
      if (previousToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
      else process.env.UPSTASH_REDIS_REST_TOKEN = previousToken;
    }
  });
});
