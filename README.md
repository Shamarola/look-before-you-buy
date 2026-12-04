# Spot the Sucker

Check any Solana token before you buy. Paste an address, get a plain-language answer: looks okay, be careful, or high risk.

> If you can't spot the sucker in your first half hour at the table, you are the sucker. — Rounders

Built from 1 Dec 2026 for the CoinGecko Superteam Earn hackathon track [Long Tail: Consumer Apps with CoinGecko Data](https://superteam.fun/earn/listing/long-tail-consumer-apps-with-coingecko-data/).

## Screenshots

These pictures show the layout. They were taken before the production deploy, so they are not the live prices a judge will see. Replace them after deploy.

Live app: `<!-- LIVE_URL -->` _(paste the Vercel URL here)_

Demo video: `<!-- DEMO_VIDEO -->` _(paste a short demo link here)_

Home, desktop.

![Home layout](docs/screenshots/home-desktop.png)

Home, phone width.

![Home layout on a phone](docs/screenshots/home-mobile.png)

A token check. With a CoinGecko Pro key this page also shows price, pools, and the chart.

![Token check layout](docs/screenshots/check-usdc-desktop.png)

What a high-risk result looks like. The coin in this picture is made up.

![High-risk result layout](docs/screenshots/example-desktop.png)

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
- `getTokenLargestAccounts`, plus the owners of those accounts, estimates how concentrated the supply is. The call retries with a short backoff, then tries one other public RPC if `SOLANA_RPC_URL` failed. A Helius URL in `SOLANA_RPC_URL` is used first. CoinGecko top holders fill in when the chain list is empty. On a very new coin, a missing holder list counts as a caution. On a well-known coin it stays neutral.
- Phantom connects with the Solana wallet adapter. After you connect, the server reads the wallet's token accounts and shows a quick verdict and a value in USD, EUR, or SEK. Nothing is signed and nothing is spent. Open a row for the full check.

A short public list of widely used tokens (USDC, JUP, and a few others) changes the wording when a known issuer can mint or freeze. Every other rule still runs. The list is in `lib/recognized.ts`. It is not a safety guarantee.

## Not financial advice

The verdict is a checklist. A coin can pass it and still lose value. A careful coin can look scary. The rules and point bands are written out at `/how-it-works`.
