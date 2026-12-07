# Spot the Sucker

Check any Solana token before you buy. Paste an address, get a plain-language answer: looks okay, be careful, or high risk.

> If you can't spot the sucker in your first half hour at the table, you are the sucker. — Rounders

Live app: [https://spot-the-sucker.vercel.app](https://spot-the-sucker.vercel.app)

Demo video: coming soon

Built from 1 Dec 2026 for the CoinGecko Superteam Earn hackathon track [Long Tail: Consumer Apps with CoinGecko Data](https://superteam.fun/earn/listing/long-tail-consumer-apps-with-coingecko-data/).

## What it does

- Paste a Solana address, or a pump.fun, DexScreener, GeckoTerminal, Birdeye, or Jupiter link.
- Get one verdict: looks okay, be careful, or high risk, with a 0–100 risk ring and the reasons in plain words.
- See who holds the supply: the top accounts as bars, with burn addresses and known pools labeled, and “Top wallets own X%” counted without them. If the chain list is missing, the same chart uses CoinGecko’s top holders.
- Recent checks stay on this device only (no account). Re-checking a coin updates that row.
- Share the verdict on X. The check URL unfurls a card with the score and the top flags.
- Scan a Phantom wallet, or paste a wallet address, and open any coin it holds.
- Switch prices between USD, EUR, and SEK.

## Screenshots

Home, with recent checks saved on this device.

![Home, with recent checks](docs/screenshots/home-desktop.png)

The same home page on a phone.

![Home on a phone](docs/screenshots/home-mobile.png)

A looks-okay check (Jupiter) on the live app.

![Jupiter check](docs/screenshots/check-jup-desktop.png)

Jupiter on a phone.

![Jupiter check on a phone](docs/screenshots/check-jup-mobile.png)

The made-up high-risk example. This coin is not real.

![High-risk example](docs/screenshots/example-desktop.png)

The card a check URL unfurls on X.

![Share card](docs/screenshots/share-card.png)

## How scoring works

The checklist in `lib/scoring.ts` adds points. Higher points mean more risk. The verdict bands are unchanged:

| Verdict | Internal points |
| --- | --- |
| Looks okay | 0–14 |
| Be careful | 15–39 |
| High risk | 40 or more |

The ring is a 0–100 display of those same bands. It does not pick a different verdict.

| On the ring | Verdict |
| --- | --- |
| 0–34 | Looks okay |
| 35–69 | Be careful |
| 70–100 | High risk |

A score above the largest stack of penalties clamps at 100. Missing data is not treated as a failure of the token while a request is still loading. The rules are also written out at `/how-it-works`.

The holder chart uses `getTokenLargestAccounts` and the mint supply. Burn addresses and accounts labeled as a pool (or matching a known pool address) are shown, then left out of the “top wallets own X%” figure. When those wallets together hold about 70% or more, the checklist adds points. One wallet holding a huge share still scores higher than that spread-out case.

## Tech stack

Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4, Solana web3.js and SPL token, CoinGecko on-chain and coin endpoints. The key stays on the server. Recent checks and the currency choice live in `localStorage`.

## Run it

Node 20 or newer.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000. Try USDC or JUP from the home page, or paste a pump.fun, DexScreener, GeckoTerminal, Birdeye, or Jupiter link.

```bash
npm test       # scoring and address parsing
npm run lint
npm run build  # production build, then npm start
```

Deploy on Vercel with zero extra config. Set the env vars in the project settings. Do not commit a key.

## Env vars

Copy `.env.example`. Expected production setting, including Vercel:

| Variable | Production value |
| --- | --- |
| `COINGECKO_API_KEY` | your CoinGecko key (never commit it) |
| `COINGECKO_API_TIER` | `pro` |
| `SOLANA_RPC_URL` | optional. Server Solana reads only. Defaults to public mainnet. A Helius URL works here. Never put this URL in a `NEXT_PUBLIC_` variable. The key in a Helius URL would ship in the browser bundle |
| `UPSTASH_REDIS_REST_URL` | optional. Shared rate limit across instances. Both this and the token must be set, or each server keeps its own memory |
| `UPSTASH_REDIS_REST_TOKEN` | optional. Shared rate limit secret. Never commit it |

`COINGECKO_API_TIER=pro` calls `https://pro-api.coingecko.com/api/v3` with the header `x-cg-pro-api-key`. A Pro key is rejected by the demo host. `analyst`, `lite`, and `enterprise` use that same Pro host and header.

`COINGECKO_API_TIER=demo` is only for a free Demo key. It calls `https://api.coingecko.com/api/v3` with `x-cg-demo-api-key`.

If `COINGECKO_API_KEY` is empty, the app still reads the token on Solana and says clearly that price and pools are missing.

## Security

- Check routes (`/api/market`, `/api/onchain`, `/api/identity`, `/api/image`) and the verdict image share one sliding window per IP. The wallet scan is limited before its body is read. A burst gets HTTP 429. The limit is shared across instances only when `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are set. Without them, each server process keeps its own memory, which is not enough on Vercel. You can also turn on [Vercel Firewall](https://vercel.com/docs/vercel-firewall) rate limiting and bot protection in the project settings. That is optional.
- The address used for the limit is Vercel's `x-vercel-forwarded-for` or the platform `request.ip`. The app does not trust the first hop of `X-Forwarded-For`.
- A mint is accepted only when it is base58, 32–44 characters, and decodes to 32 bytes. Anything else is HTTP 400 and is not sent upstream. API routes accept GET and HEAD only, except `POST /api/wallet/scan`.
- Prices, chain reads, and the share-card verdict are kept in memory for about 90 seconds, and successful responses send `Cache-Control` for the same window. Upstream calls time out and stop reading after a size cap.
- Pages send a nonce-based Content-Security-Policy in production (`script-src` does not use `'unsafe-inline'` or `'unsafe-eval'`), plus `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, and `upgrade-insecure-requests` on https. Also `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, a strict referrer policy, a locked-down Permissions-Policy, and HSTS. `X-Powered-By` is off.
- API errors are generic. Responses do not include upstream bodies, stack traces, or the RPC URL.
- The share card does not fetch remote images. Any server-side image fetch is limited to a short allowlist (CoinGecko, ipfs.io, arweave.net, Jupiter), must be `image/*`, and is capped in size and time. Metadata JSON is https-only and does not follow redirects.
- `COINGECKO_API_KEY` and `SOLANA_RPC_URL` are read only on the server. They are not `NEXT_PUBLIC` and are not imported by client components. The browser wallet uses the public mainnet endpoint. Never put a Helius URL in a `NEXT_PUBLIC_` variable.
- Token names and symbols are stripped of control characters and markup before they are shown or drawn on the share card.
- Dependency updates are opened by Dependabot. CodeQL runs on pull requests. See `SECURITY.md` for how to report a vulnerability.

## How CoinGecko API is used

Every CoinGecko call is made on the server. The key never reaches the browser. Responses are cached in memory for about 90 seconds for prices, and longer for token info and exchange rates, so a refresh does not hammer the API.

For a Solana mint the server asks:

- `GET /onchain/networks/solana/tokens/{address}?include=top_pools` for price, market cap, FDV, liquidity, volume, and the busiest pools. If the token-level liquidity is empty, the pool reserves are used instead. `launchpad_details` shows bonding-curve progress when CoinGecko sends it.
- `GET /onchain/networks/solana/tokens/{address}/info` for the image, description, honeypot flag (`is_honeypot`, including `"unknown"`), creator holding share, and, when the plan sends them, `sell_tax`, `buy_tax`, and `is_mintable`
- `GET /onchain/networks/solana/tokens/{address}/holders_chart?timeframe=7d` on the Pro host for a holder-count trend. A missing or forbidden response is ignored
- Pool payloads already include `transactions` (buys, sells, buyers, sellers) and any `locked_liquidity_percentage`. Those drive the selling-pressure, wash-volume, and locked-liquidity lines
- Name and logo also come from the chain when CoinGecko has no key: Token-2022 metadata, the Metaplex metadata account, the JSON at its `uri` (https, ipfs, or arweave only), and the public Jupiter token search as a last resort. CoinGecko still wins when it has a name or image. That lookup is a separate request so it does not hold up the verdict
- `GET /onchain/networks/solana/pools/{pool}/ohlcv/hour` for the chart (this pool chart works on Demo and Pro)
- `GET /coins/{id}` when the token is listed on CoinGecko, to fill any market fields the onchain payload left out
- `GET /simple/price?ids=usd-coin&vs_currencies=usd,eur,sek` for the currency switch
- `GET /onchain/networks/solana/tokens/multi/{addresses}` when scanning a wallet
- `GET /onchain/networks/solana/pools/{address}` when the pasted link is a trading pool, so we can find the token
- `GET /onchain/networks/solana/tokens/{address}/top_holders` on the Pro host, when the plan allows it. A missing or forbidden response is ignored

The verdict itself is not CoinGecko's. CoinGecko supplies the market facts. The checklist in `lib/scoring.ts` turns those facts into words.

Data provided by [CoinGecko](https://www.coingecko.com/).

## How Solana is used

The server reads mainnet. It does not send transactions.

- The mint account gives decimals, supply, mint authority, and freeze authority.
- Token-2022 mints are unpacked for the extras that can hurt a seller: transfer fee, permanent delegate, non-transferable, transfer hook, frozen-by-default, and pause.
- `getTokenLargestAccounts`, plus the owners of those accounts, estimates how concentrated the supply is. The check page charts the top accounts and the share held by wallets after burn and pool accounts are labeled. The call retries with a short backoff, then tries one other public RPC if `SOLANA_RPC_URL` failed. A Helius URL in `SOLANA_RPC_URL` is used first. CoinGecko top holders fill in when the chain list is empty. On a very new coin, a missing holder list counts as a caution. On a well-known coin it stays neutral.
- Phantom connects with the Solana wallet adapter. After you connect, the server reads the wallet's token accounts and shows a quick verdict and a value in USD, EUR, or SEK. Nothing is signed and nothing is spent. Open a row for the full check.

A short public list of widely used tokens (USDC, JUP, and a few others) changes the wording when a known issuer can mint or freeze. Every other rule still runs. The list is in `lib/recognized.ts`. It is not a safety guarantee.

## Not financial advice

The verdict is a checklist. A coin can pass it and still lose value. A careful coin can look scary. The rules and point bands are written out at `/how-it-works`.
