export type RecognizedToken = {
  name: string;
  symbol: string;
  note: string;
};

/**
 * A short public list of widely used tokens. Issuer powers (mint and freeze)
 * are explained in context instead of scored like an anonymous creator.
 * Every other check still runs. This is not a safety guarantee.
 */
export const RECOGNIZED: Record<string, RecognizedToken> = {
  EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: {
    name: "USD Coin",
    symbol: "USDC",
    note: "This is Circle's widely used dollar coin. The company can issue new coins and freeze coins in specific wallets. That is how this official coin works.",
  },
  Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB: {
    name: "Tether USD",
    symbol: "USDT",
    note: "This is Tether's widely used dollar coin. The company can issue new coins and freeze coins in specific wallets.",
  },
  So11111111111111111111111111111111111111112: {
    name: "Wrapped SOL",
    symbol: "SOL",
    note: "Wrapped SOL is Solana's own coin, packaged so it can trade like other tokens.",
  },
  JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN: {
    name: "Jupiter",
    symbol: "JUP",
    note: "This is the token of Jupiter, a widely used Solana trading app.",
  },
  DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263: {
    name: "Bonk",
    symbol: "BONK",
    note: "This is Bonk, a widely traded Solana community coin. Popular does not mean risk-free.",
  },
  "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R": {
    name: "Raydium",
    symbol: "RAY",
    note: "This is the token of Raydium, a long-running Solana trading venue.",
  },
  mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So: {
    name: "Marinade staked SOL",
    symbol: "mSOL",
    note: "This is a widely used receipt for staked SOL. Its price is meant to follow staked Solana, not a new coin.",
  },
  J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn: {
    name: "Jito Staked SOL",
    symbol: "JitoSOL",
    note: "This is a widely used receipt for staked SOL. Its price is meant to follow staked Solana, not a new coin.",
  },
  "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo": {
    name: "PayPal USD",
    symbol: "PYUSD",
    note: "This is PayPal's dollar coin. The company can issue new coins. It also has extra controls that are called out separately when they are turned on.",
  },
  EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm: {
    name: "dogwifhat",
    symbol: "WIF",
    note: "This is a widely traded Solana meme coin. A famous name does not remove risk.",
  },
};

export function recognizedToken(mint: string): RecognizedToken | null {
  return RECOGNIZED[mint] ?? null;
}
