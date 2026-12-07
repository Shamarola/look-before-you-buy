import { describe, expect, it } from "vitest";
import { SAMPLE_TOKENS } from "./examples";
import { isPubkey } from "./parse-mint";
import { recognizedToken } from "./recognized";

describe("sample tokens", () => {
  it("links one tap to a real check for known Solana tokens", () => {
    const symbols = SAMPLE_TOKENS.map((token) => token.symbol);
    expect(symbols).toEqual(["BONK", "JUP", "WIF", "RAY", "JitoSOL", "USDC"]);
    for (const token of SAMPLE_TOKENS) {
      expect(isPubkey(token.mint)).toBe(true);
      expect(recognizedToken(token.mint)?.symbol).toBe(token.symbol);
      expect(token.name.length).toBeGreaterThan(0);
      expect(token.mint).not.toMatch(/[/?#]/);
    }
  });
});
