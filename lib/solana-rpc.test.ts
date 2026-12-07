import { afterEach, describe, expect, it } from "vitest";
import { rpcUrl } from "./solana";

describe("rpcUrl", () => {
  const previous = process.env.SOLANA_RPC_URL;

  afterEach(() => {
    if (previous === undefined) delete process.env.SOLANA_RPC_URL;
    else process.env.SOLANA_RPC_URL = previous;
  });

  it("reads SOLANA_RPC_URL and falls back to public mainnet", () => {
    process.env.SOLANA_RPC_URL = "https://rpc.example.test/helius";
    expect(rpcUrl()).toBe("https://rpc.example.test/helius");
    process.env.SOLANA_RPC_URL = "   ";
    expect(rpcUrl()).toBe("https://api.mainnet-beta.solana.com");
    delete process.env.SOLANA_RPC_URL;
    expect(rpcUrl()).toBe("https://api.mainnet-beta.solana.com");
  });
});
