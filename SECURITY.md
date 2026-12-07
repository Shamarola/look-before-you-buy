# Security

Spot the Sucker reads public market data and Solana accounts. It does not custody funds or ask for a signature.

## Reporting a vulnerability

Please use [GitHub private vulnerability reporting](https://github.com/Shamarola/look-before-you-buy/security/advisories/new) for this repository.

Do not open a public issue for a security problem, and do not include API keys, RPC URLs, or other secrets in the report.

## Known dependency limits

`npm audit --omit=dev` still reports `bigint-buffer` (and the Solana packages that depend on it) as high. The only automatic fix downgrades `@solana/spl-token` to 0.1.8, which cannot read current token accounts. There is no patched release of `bigint-buffer`. We do not pass attacker-controlled byte lengths into `toBigIntLE` ourselves. PostCSS is pinned to 8.5.34 via `overrides` so the Next.js copy is not the vulnerable range.

## What we treat as in scope

- Leaking `COINGECKO_API_KEY` or `SOLANA_RPC_URL` to the browser or an API response
- Server-side request forgery through token metadata or the share card
- Authentication or rate-limit bypasses that let one client exhaust the upstream APIs
