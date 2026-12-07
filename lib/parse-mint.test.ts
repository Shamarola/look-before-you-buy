import { describe, expect, it } from "vitest";
import { isPubkey, parseMintInput } from "./parse-mint";

const JUP = "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const POOL = "C8Gr6AUuq9hEdSYJzoEpNcdjpojPZwqG5MtQbeouNNwg";

describe("parseMintInput", () => {
  it("accepts a raw mint and trims whitespace", () => {
    const parsed = parseMintInput(`  ${JUP}\n`);
    expect(parsed).toEqual({ ok: true, address: JUP, kind: "mint", source: "address" });
  });

  it("extracts a mint from a sentence", () => {
    const parsed = parseMintInput(`check this ${USDC} please`);
    expect(parsed.ok && parsed.address).toBe(USDC);
  });

  it("reads pump.fun, Birdeye, Jupiter, and GeckoTerminal token links", () => {
    expect(parseMintInput(`https://pump.fun/coin/${JUP}?foo=1`)).toMatchObject({
      address: JUP,
      kind: "mint",
      source: "pump",
    });
    expect(parseMintInput(`https://birdeye.so/token/${JUP}?chain=solana`)).toMatchObject({
      address: JUP,
      kind: "mint",
      source: "birdeye",
    });
    expect(parseMintInput(`https://jup.ag/swap/SOL-${JUP}`)).toMatchObject({
      address: JUP,
      kind: "mint",
      source: "jupiter",
    });
    expect(parseMintInput(`https://jup.ag/tokens/${USDC}`)).toMatchObject({ address: USDC, source: "jupiter" });
    expect(parseMintInput(`https://www.geckoterminal.com/solana/tokens/${JUP}`)).toMatchObject({
      address: JUP,
      kind: "mint",
      source: "geckoterminal",
    });
  });

  it("treats pool links as pools and DexScreener links as ambiguous", () => {
    expect(parseMintInput(`https://www.geckoterminal.com/solana/pools/${POOL}`)).toMatchObject({
      address: POOL,
      kind: "pool",
      source: "geckoterminal",
    });
    expect(parseMintInput(`https://dexscreener.com/solana/${POOL}`)).toMatchObject({
      address: POOL,
      kind: "ambiguous",
      source: "dexscreener",
    });
  });

  it("rejects empty text, ethereum addresses, and symbol-only links", () => {
    expect(parseMintInput("")).toMatchObject({ ok: false });
    expect(parseMintInput("0x6982508145454ce325ddbe47a25d4ec3d2311933").ok).toBe(false);
    expect(parseMintInput("https://jup.ag/swap/SOL-USDC").ok).toBe(false);
  });

  it("checks that real mints are 32-byte pubkeys", () => {
    expect(isPubkey(JUP)).toBe(true);
    expect(isPubkey(USDC)).toBe(true);
    expect(isPubkey("not-an-address")).toBe(false);
    expect(isPubkey(`${JUP}1`)).toBe(false);
    expect(isPubkey(JUP.slice(0, 31))).toBe(false);
    expect(isPubkey(`0${JUP.slice(1)}`)).toBe(false);
    expect(isPubkey("1".repeat(32))).toBe(false);
  });
});
