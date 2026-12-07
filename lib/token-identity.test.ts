import { pack, unpack } from "@solana/spl-token-metadata";
import { PublicKey } from "@solana/web3.js";
import { describe, expect, it } from "vitest";
import {
  cleanMetaString,
  formatTokenTitle,
  mergeTokenIdentity,
  parseJupiterSearch,
  parseMetaplexMetadata,
  parseOffchainMetadata,
  toHttpUrl,
} from "./token-identity";

const JUP = "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN";

function borshString(value: string): Buffer {
  const bytes = Buffer.from(value, "utf8");
  const length = Buffer.alloc(4);
  length.writeUInt32LE(bytes.length);
  return Buffer.concat([length, bytes]);
}

describe("token identity", () => {
  it("strips null padding from metadata strings", () => {
    expect(cleanMetaString("Jupiter\u0000\u0000")).toBe("Jupiter");
    expect(cleanMetaString("\u0000")).toBeNull();
  });

  it("parses a Metaplex metadata account", () => {
    const data = Buffer.concat([
      Buffer.from([4]),
      Buffer.alloc(32),
      Buffer.alloc(32),
      borshString("Bonk\u0000\u0000"),
      borshString("BONK"),
      borshString("https://arweave.net/bonk.json"),
    ]);
    expect(parseMetaplexMetadata(data)).toEqual({
      name: "Bonk",
      symbol: "BONK",
      uri: "https://arweave.net/bonk.json",
    });
    expect(parseMetaplexMetadata(Buffer.from([1, 2, 3]))).toBeNull();
  });

  it("round-trips Token-2022 metadata and strips padding", () => {
    const packed = pack({
      mint: PublicKey.default,
      name: "Pay\u0000",
      symbol: "PY\u0000",
      uri: "ipfs://bafybeiexample",
      additionalMetadata: [],
    });
    const meta = unpack(packed);
    expect(cleanMetaString(meta.name)).toBe("Pay");
    expect(cleanMetaString(meta.symbol)).toBe("PY");
    expect(toHttpUrl(meta.uri)).toBe("https://ipfs.io/ipfs/bafybeiexample");
  });

  it("only allows https, ipfs, and arweave metadata urls", () => {
    expect(toHttpUrl("https://example.com/a.json")).toBe("https://example.com/a.json");
    expect(toHttpUrl("ipfs://ipfs/cid123")).toBe("https://ipfs.io/ipfs/cid123");
    expect(toHttpUrl("ar://tx123")).toBe("https://arweave.net/tx123");
    expect(toHttpUrl("http://example.com/a.json")).toBeNull();
    expect(toHttpUrl("https://127.0.0.1/a.json")).toBeNull();
    expect(toHttpUrl("https://169.254.169.254/latest")).toBeNull();
    expect(toHttpUrl("javascript:alert(1)")).toBeNull();
  });

  it("reads an off-chain metadata json image", () => {
    expect(parseOffchainMetadata({ name: "Bonk", symbol: "BONK", image: "ipfs://cid" })).toEqual({
      name: "Bonk",
      symbol: "BONK",
      imageUrl: "https://ipfs.io/ipfs/cid",
    });
  });

  it("reads a Jupiter search hit for the exact mint", () => {
    const parsed = parseJupiterSearch(
      [{ id: JUP, name: "Jupiter", symbol: "JUP", icon: "https://static.example/jup.webp" }, { id: "other", name: "No" }],
      JUP,
    );
    expect(parsed).toEqual({ name: "Jupiter", symbol: "JUP", imageUrl: "https://static.example/jup.webp" });
  });

  it("lets CoinGecko win, then chain, then Jupiter", () => {
    const merged = mergeTokenIdentity({
      coingecko: { name: "USD Coin", symbol: "USDC", imageUrl: "https://coingecko.example/usdc.png" },
      onchain: { name: "USD Coin (on chain)", symbol: "USDC", imageUrl: "https://chain.example/usdc.png" },
      jupiter: { name: "USDC", symbol: "USDC", imageUrl: "https://jup.example/usdc.png" },
    });
    expect(merged).toEqual({
      name: "USD Coin",
      symbol: "USDC",
      imageUrl: "https://coingecko.example/usdc.png",
    });
    expect(formatTokenTitle("USD Coin", "USDC")).toBe("USD Coin $USDC");
    expect(formatTokenTitle(null, null)).toBe("This token");
    expect(formatTokenTitle(null, "BONK")).toBe("$BONK");
  });
});
