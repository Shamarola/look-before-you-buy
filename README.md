# Spot the Sucker

Check any Solana token before you buy. Paste an address, get a plain-language answer: looks okay, be careful, or high risk.

> If you can't spot the sucker in your first half hour at the table, you are the sucker. — Rounders

Built from 1 Dec 2026 for the CoinGecko Superteam Earn hackathon track [Long Tail: Consumer Apps with CoinGecko Data](https://superteam.fun/earn/listing/long-tail-consumer-apps-with-coingecko-data/).

## Screenshots

Home, desktop.

![Spot the Sucker home on a desktop](docs/screenshots/home-desktop.png)

Home, phone width.

![Spot the Sucker home on a phone](docs/screenshots/home-mobile.png)

A real mainnet check of USDC. Mint and freeze powers are explained as the issuer's, not as a random creator. Price and the chart appear once a CoinGecko key is set.

![USDC check](docs/screenshots/check-usdc-desktop.png)

What a high-risk result looks like. This coin is made up, so you can see the red case without picking on a real token.

![Made-up high-risk result](docs/screenshots/example-desktop.png)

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
| `SOLANA_RPC_URL` | optional. Defaults to public mainnet |
| `NEXT_PUBLIC_SOLANA_RPC_URL` | optional. Browser wallet connection only |

`COINGECKO_API_TIER=pro` calls `https://pro-api.coingecko.com/api/v3` with the header `x-cg-pro-api-key`. A Pro key is rejected by the demo host. `analyst`, `lite`, and `enterprise` use that same Pro host and header.

`COINGECKO_API_TIER=demo` is only for a free Demo key. It calls `https://api.coingecko.com/api/v3` with `x-cg-demo-api-key`.

If `COINGECKO_API_KEY` is empty, the app still reads the token on Solana and says clearly that price and pools are missing.

## How CoinGecko API is used

Every CoinGecko call is made on the server. The key never reaches the browser. Responses are cached in memory for a short time (about 45 seconds for prices, longer for token info and exchange rates) so a refresh does not hammer the API.

For a Solana mint the server asks:

- `GET /onchain/networks/solana/tokens/{address}?include=top_pools` for price, market cap, FDV, liquidity, volume, and the busiest pools
- `GET /onchain/networks/solana/tokens/{address}/info` for the image, description, honeypot flag, and creator holding share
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
- `getTokenLargestAccounts`, plus the owners of those accounts, estimates how concentrated the supply is. The public mainnet RPC often refuses that one call. When it does, a Pro CoinGecko top-holder response is used instead. The page says so either way, and a missing list is not treated as a pass.
- Phantom connects with the Solana wallet adapter. After you connect, the server reads the wallet's token accounts and shows a quick verdict and a value in USD, EUR, or SEK. Nothing is signed and nothing is spent. Open a row for the full check.

A short public list of widely used tokens (USDC, JUP, and a few others) changes the wording when a known issuer can mint or freeze. Every other rule still runs. The list is in `lib/recognized.ts`. It is not a safety guarantee.

## Not financial advice

The verdict is a checklist. A coin can pass it and still lose value. A careful coin can look scary. The rules and point bands are written out at `/how-it-works`.
