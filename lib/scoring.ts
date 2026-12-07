import { ageFrom, compactUsd } from "./format";
import { resolveHolders, summarizeHolders, TOP10_WALLET_WARN } from "./holders";
import { recognizedToken } from "./recognized";
import type {
  HolderFact,
  MarketFacts,
  OnchainFacts,
  Reason,
  ScoreResult,
  Severity,
} from "./types";

/**
 * Rules-based risk score. Higher points mean more risk.
 * Bands: 0–14 looks okay, 15–39 be careful, 40+ high risk.
 * Missing data is not treated as a failure of the token while a request
 * is still in flight (market or chain passed as null).
 */
export const POINTS = {
  mintAuthority: 32,
  mintAuthorityKnown: 3,
  freezeAuthority: 22,
  freezeAuthorityKnown: 3,
  nonTransferable: 40,
  permanentDelegate: 30,
  pausable: 24,
  defaultFrozen: 18,
  transferFeeHigh: 22,
  transferFee: 12,
  transferHook: 16,
  mintClose: 4,
  top1: 20,
  top3: 16,
  top1Mild: 10,
  top10: 8,
  labeledHolder: 8,
  liquidityDust: 30,
  liquidityLow: 18,
  liquidityThin: 8,
  ageHour: 24,
  ageDay: 14,
  ageWeek: 6,
  priceCrash: 18,
  priceDrop: 10,
  priceSpike: 10,
  thinVolume: 6,
  noPool: 16,
  fdvGap: 12,
  honeypot: 40,
  devHoldingHigh: 18,
  devHolding: 10,
  holdersUnknownNew: 12,
  sellTax: 12,
  sellTaxHigh: 22,
  sellPressure: 10,
  washVolume: 10,
  unlockedLp: 10,
  liquidityDrain: 22,
  greenMax: 14,
  yellowMax: 39,
} as const;

/**
 * Largest point total the 0–100 ring treats as full.
 * One maximum from each stackable group. Higher totals clamp to 100.
 * This does not move the verdict cutoffs in POINTS.
 */
export const RISK_POINT_CEILING =
  POINTS.mintAuthority +
  POINTS.freezeAuthority +
  POINTS.nonTransferable +
  POINTS.permanentDelegate +
  POINTS.pausable +
  POINTS.defaultFrozen +
  POINTS.transferFeeHigh +
  POINTS.transferHook +
  POINTS.mintClose +
  POINTS.top1 +
  POINTS.liquidityDust +
  POINTS.ageHour +
  POINTS.priceCrash * 2 +
  POINTS.thinVolume +
  POINTS.fdvGap +
  POINTS.honeypot +
  POINTS.devHoldingHigh +
  POINTS.sellTaxHigh +
  POINTS.sellTax +
  POINTS.sellPressure * 2 +
  POINTS.washVolume +
  POINTS.unlockedLp +
  POINTS.liquidityDrain;

/** Where each verdict sits on the 0–100 ring. */
export const RISK_DISPLAY = {
  max: 100,
  okayMax: 34,
  carefulMax: 69,
  highMin: 70,
} as const;

function scaleBand(value: number, from: number, to: number, outFrom: number, outTo: number): number {
  if (to === from) return outTo;
  const t = (value - from) / (to - from);
  return Math.round(outFrom + t * (outTo - outFrom));
}

/**
 * Map an internal point total onto the 0–100 ring.
 * Looks okay stays 0–34, be careful 35–69, and high risk 70–100.
 * The verdict itself is still decided only by POINTS.greenMax and POINTS.yellowMax.
 */
export function displayRiskScore(points: number): number {
  const raw = Number.isFinite(points) ? Math.max(0, points) : 0;
  if (raw <= POINTS.greenMax) return scaleBand(raw, 0, POINTS.greenMax, 0, RISK_DISPLAY.okayMax);
  if (raw <= POINTS.yellowMax) return scaleBand(raw, POINTS.greenMax, POINTS.yellowMax, RISK_DISPLAY.okayMax, RISK_DISPLAY.carefulMax);
  const capped = Math.min(raw, RISK_POINT_CEILING);
  return scaleBand(capped, POINTS.yellowMax, RISK_POINT_CEILING, RISK_DISPLAY.highMin, RISK_DISPLAY.max);
}

export const RULES: { title: string; plain: string; points: string }[] = [
  {
    title: "Someone can still mint more coins",
    plain: "If an unknown creator can create more coins, everyone else's coins can be watered down.",
    points: `+${POINTS.mintAuthority}`,
  },
  {
    title: "Someone can freeze wallets",
    plain: "A freeze switch can stop coins from moving, which can stop you from selling.",
    points: `+${POINTS.freezeAuthority}`,
  },
  {
    title: "Known issuer powers",
    plain: "For a short list of widely used tokens (such as USDC), minting and freezing are explained as the issuer's normal powers and scored lightly. Other checks still run.",
    points: `+${POINTS.mintAuthorityKnown} each`,
  },
  {
    title: "Coins cannot be sent",
    plain: "If the token is non-transferable, you may be unable to sell.",
    points: `+${POINTS.nonTransferable}`,
  },
  {
    title: "Someone can move coins out of any wallet",
    plain: "A permanent delegate is allowed to take coins from holders.",
    points: `+${POINTS.permanentDelegate}`,
  },
  {
    title: "Transfers can be paused",
    plain: "If someone can pause all transfers, selling can stop.",
    points: `+${POINTS.pausable}`,
  },
  {
    title: "New wallets start frozen",
    plain: "You may be unable to move coins until someone unfreezes you.",
    points: `+${POINTS.defaultFrozen}`,
  },
  {
    title: "A fee is taken when coins move",
    plain: "A transfer fee comes out of the amount you send or sell. Above 5% is treated more harshly.",
    points: `+${POINTS.transferFee} to +${POINTS.transferFeeHigh}`,
  },
  {
    title: "An extra program runs on every transfer",
    plain: "A transfer hook can block a sale or change the amount.",
    points: `+${POINTS.transferHook}`,
  },
  {
    title: "Biggest wallets hidden on a new coin",
    plain: "If we cannot see holders on a very new coin, that missing picture counts as a caution. On an established coin it stays neutral.",
    points: `+${POINTS.holdersUnknownNew}`,
  },
  {
    title: "A few wallets hold most of the supply",
    plain: "If one wallet holds 40% or more, or three hold 70% or more, they can crash the price by selling. A labeled exchange is scored more gently.",
    points: `+${POINTS.top10} to +${POINTS.top1}`,
  },
  {
    title: "Thin liquidity",
    plain: "Liquidity is money sitting in trading pools. Under about $1k is severe, under $10k is high risk, under $50k is a warning.",
    points: `+${POINTS.liquidityThin} to +${POINTS.liquidityDust}`,
  },
  {
    title: "Very new trading",
    plain: "Under an hour is severe, under a day is a strong warning, under a week is a mild warning.",
    points: `+${POINTS.ageWeek} to +${POINTS.ageHour}`,
  },
  {
    title: "A sharp price move",
    plain: "A drop of 60% or more in a day is severe. A drop of 30% or a jump of 300% is a warning.",
    points: `+${POINTS.priceDrop} to +${POINTS.priceCrash}`,
  },
  {
    title: "Almost nobody is trading it",
    plain: "Very low 24 hour volume on a thin pool means a sale can be hard.",
    points: `+${POINTS.thinVolume}`,
  },
  {
    title: "No trading pool on CoinGecko",
    plain: "If CoinGecko has no pool, the coin may be brand new or not actually trading.",
    points: `+${POINTS.noPool}`,
  },
  {
    title: "Full supply value dwarfs today's market",
    plain: "If the value of every coin is more than 20 times the market size, more coins may still reach the market.",
    points: `+${POINTS.fdvGap}`,
  },
  {
    title: "A sell fee above 10%",
    plain: "If more than 10% is taken when you sell, that is a caution. A huge fee can mean you barely get anything back.",
    points: `+${POINTS.sellTax} to +${POINTS.sellTaxHigh}`,
  },
  {
    title: "Far more selling than buying",
    plain: "When sells dwarf buys, people are leaving. That can keep pushing the price down.",
    points: `+${POINTS.sellPressure}`,
  },
  {
    title: "Trading looks strangely busy",
    plain: "Huge volume on a small pool with few traders can be wash trading. The activity may not be real demand.",
    points: `+${POINTS.washVolume}`,
  },
  {
    title: "Pool money can be pulled",
    plain: "If the trading pool is unlocked on a new coin, the people who added the money can take it back.",
    points: `+${POINTS.unlockedLp}`,
  },
  {
    title: "Pool money fell hard this week",
    plain: "A large drop in liquidity means it is getting harder to sell.",
    points: `+${POINTS.liquidityDrain}`,
  },
  {
    title: "Flagged as a honeypot",
    plain: "CoinGecko says people may be able to buy but not sell.",
    points: `+${POINTS.honeypot}`,
  },
  {
    title: "The creator still holds a lot",
    plain: "If the creator's wallets hold 20% or more of the supply, a single seller can move the price. 50% or more is severe.",
    points: `+${POINTS.devHolding} to +${POINTS.devHoldingHigh}`,
  },
];

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;

export type ScoreInput = {
  mint: string;
  onchain: OnchainFacts | null;
  market: MarketFacts | null;
  now?: number;
  /** Quick wallet rows skip the holder-spread check. */
  scope?: "full" | "quick";
};

const RANK: Record<Severity, number> = { bad: 0, warn: 1, info: 2, good: 3 };

function reason(id: string, severity: Severity, title: string, why: string, points: number): Reason {
  return { id, severity, title, why, points };
}

function selectReasons(all: Reason[]): Reason[] {
  const sorted = [...all].sort((a, b) => RANK[a.severity] - RANK[b.severity] || b.points - a.points);
  if (sorted.length <= 8) return sorted;
  const serious = sorted.filter((item) => item.severity === "bad" || item.severity === "warn");
  const rest = sorted.filter((item) => item.severity === "info" || item.severity === "good");
  const picked = serious.slice(0, 8);
  for (const item of rest) {
    if (picked.length >= 8) break;
    picked.push(item);
  }
  return picked.slice(0, 8);
}

function roundPct(value: number): string {
  return `${Math.round(value)}%`;
}

function holdersFromMarket(onchain: OnchainFacts | null, market: MarketFacts | null): OnchainFacts | null {
  if (!onchain?.isMint) return onchain;
  const resolved = resolveHolders(onchain, market);
  if (resolved.source !== "coingecko") return onchain;
  return { ...onchain, holders: resolved.holders };
}

function sumPct(holders: { pct: number }[], count: number): number {
  return holders.slice(0, count).reduce((total, holder) => total + holder.pct, 0);
}

function isVeryNewToken(mint: string, market: MarketFacts | null, now: number): boolean {
  if (!market?.available) return false;
  const created = market.poolCreatedAt ? Date.parse(market.poolCreatedAt) : NaN;
  const age = Number.isFinite(created) ? Math.max(0, now - created) : null;
  const liquidity = market.liquidityUsd;
  if (age != null && age < 7 * DAY) return true;
  if (age == null && liquidity != null && liquidity < 50_000) return true;
  const pumpMint = mint.toLowerCase().endsWith("pump");
  if (pumpMint && (age == null || age < 14 * DAY) && (liquidity == null || liquidity < 250_000)) return true;
  return false;
}

function concentration(holders: HolderFact[], recognized: boolean, veryNew: boolean, poolAddresses: string[] = []): Reason {
  const ranked = summarizeHolders(holders, poolAddresses).wallets;
  if (ranked.length === 0) {
    const burned = holders.filter((holder) => holder.isBurn).reduce((total, holder) => total + holder.pct, 0);
    if (burned >= 20) {
      return reason(
        "burned",
        "info",
        `About ${roundPct(burned)} of the supply is burned`,
        "Burned coins are sent to an address nobody can spend. They don't sit in someone's wallet waiting to be sold.",
        0,
      );
    }
    if (!recognized && veryNew) {
      return reason(
        "holders-unknown",
        "warn",
        "We couldn't see who holds this new coin",
        "On a brand-new coin, the biggest wallets are often the creator or a launch pool. When that list is missing, treat it as a reason to be careful, not as a clean bill of health.",
        POINTS.holdersUnknownNew,
      );
    }
    return reason(
      "holders-unknown",
      "info",
      "We couldn't see the biggest wallets",
      "The holder list didn't come back. That is unknown, not a pass. On a well-known coin this is usually a busy network, not a hidden owner.",
      0,
    );
  }
  const top1 = ranked[0];
  const top3 = sumPct(ranked, 3);
  const top10 = sumPct(ranked, 10);
  const labeled = Boolean(top1.label);

  if (!recognized && top1.pct >= 40) {
    if (labeled) {
      return reason(
        "concentration",
        "warn",
        `One labeled wallet holds ${roundPct(top1.pct)} of the supply (${top1.label})`,
        "A named exchange or pool is less worrying than an unnamed wallet, but a share this large can still move the price.",
        POINTS.labeledHolder,
      );
    }
    return reason(
      "concentration",
      "bad",
      `One wallet holds ${roundPct(top1.pct)} of the supply`,
      "If that wallet sells, the price can collapse. A trading pool can also sit in this list, which is more normal than a personal wallet.",
      POINTS.top1,
    );
  }

  if (!recognized && top3 >= 70) {
    return reason(
      "concentration",
      "bad",
      `3 wallets hold ${roundPct(top3)} of the supply`,
      "If a few wallets sell at once, the price can crash. One of them may be a trading pool, which is normal. The rest may be people.",
      POINTS.top3,
    );
  }

  if (!recognized && top1.pct >= 20) {
    return reason(
      "concentration",
      "warn",
      `One wallet holds ${roundPct(top1.pct)} of the supply`,
      "A wallet that size can push the price around if it sells. It might be a trading pool, or it might be a person.",
      POINTS.top1Mild,
    );
  }

  if (!recognized && top10 >= TOP10_WALLET_WARN) {
    const title =
      ranked.length >= 10
        ? `The 10 biggest wallets hold ${roundPct(top10)} of the supply`
        : `The biggest wallets hold ${roundPct(top10)} of the supply`;
    return reason(
      "concentration",
      "warn",
      title,
      "Ownership is tightly packed once pools and burn addresses are set aside. A few sellers can dominate the market.",
      POINTS.top10,
    );
  }

  if (recognized) {
    return reason(
      "concentration",
      "good",
      "Big wallets here are usually exchanges and pools",
      "Well-known coins often show large holding accounts. Those are commonly trading venues, not one person waiting to sell.",
      0,
    );
  }

  return reason(
    "concentration",
    "good",
    "No single wallet holds a huge share",
    "The largest wallets we could see don't control most of the coins. This can still change.",
    0,
  );
}

function liquidityReason(liquidity: number): Reason {
  const money = compactUsd(liquidity);
  if (liquidity < 1_000) {
    return reason(
      "liquidity",
      "bad",
      `Only ${money} of liquidity, so selling could be very hard`,
      "Liquidity is the money sitting in trading pools. When it is this small, even a modest sale can crash the price, or fail.",
      POINTS.liquidityDust,
    );
  }
  if (liquidity < 10_000) {
    return reason(
      "liquidity",
      "bad",
      `Only ${money} liquidity, so selling could be hard`,
      "There isn't much money waiting on the other side of a trade. A sale can move the price a lot.",
      POINTS.liquidityLow,
    );
  }
  if (liquidity < 50_000) {
    return reason(
      "liquidity",
      "warn",
      `About ${money} liquidity, so a larger sale moves the price`,
      "You can probably trade a small amount. A bigger sale can get a much worse price than the one on screen.",
      POINTS.liquidityThin,
    );
  }
  if (liquidity >= 1_000_000) {
    return reason(
      "liquidity",
      "good",
      `About ${money} liquidity, so buying and selling is usually easy`,
      "A deep pool means there is real money on both sides. It does not mean the price will stay still.",
      0,
    );
  }
  return reason(
    "liquidity",
    "good",
    `About ${money} liquidity, a reasonable cushion for small trades`,
    "There is enough in the pool for ordinary trades. A very large sale can still move the price.",
    0,
  );
}

function ageReason(iso: string, now: number, recognized: boolean): Reason | null {
  const age = ageFrom(iso, now);
  if (!age) {
    return reason("age", "info", "We couldn't tell when trading started", "The pool didn't include a creation time.", 0);
  }
  if (age.ms < HOUR) {
    return reason(
      "age",
      "bad",
      age.title,
      "Brand-new coins are where most sudden losses happen. The price you see may not exist an hour from now.",
      POINTS.ageHour,
    );
  }
  if (age.ms < DAY) {
    return reason(
      "age",
      "warn",
      age.title,
      "Coins this new have very little history. A pretty chart can still fall to zero.",
      POINTS.ageDay,
    );
  }
  if (age.ms < WEEK) {
    return reason(
      "age",
      "warn",
      age.title,
      "A few days of trading is not a long track record. Treat it as new.",
      POINTS.ageWeek,
    );
  }
  if (recognized) return null;
  if (age.ms < 30 * DAY) {
    return reason(
      "age",
      "info",
      `Oldest pool we found: ${age.phrase} ago`,
      "This is the oldest busy pool in the data, not necessarily the day the coin was created.",
      0,
    );
  }
  return reason(
    "age",
    "info",
    `Oldest pool we found: ${age.phrase}`,
    "This is the oldest busy pool CoinGecko returned. A well-known coin can be older than that pool.",
    0,
  );
}

function priceReason(change: number): Reason {
  const rounded = Math.round(Math.abs(change));
  if (change <= -60) {
    return reason(
      "price",
      "bad",
      `Price fell ${rounded}% in 24h`,
      "A fall this large often means people are rushing out. It can keep falling.",
      POINTS.priceCrash,
    );
  }
  if (change <= -30) {
    return reason(
      "price",
      "warn",
      `Price fell ${rounded}% in 24h`,
      "A drop like this is a sign of stress. Look at the other reasons before you buy the dip.",
      POINTS.priceDrop,
    );
  }
  if (change >= 300) {
    return reason(
      "price",
      "warn",
      `Price jumped ${rounded}% in 24h`,
      "Very fast jumps often fall back. Buying after a spike is how a lot of people lose money.",
      POINTS.priceSpike,
    );
  }
  if (change >= -10 && change <= 15) {
    return reason(
      "price",
      "good",
      `Price changed ${change > 0 ? "+" : ""}${Math.round(change * 10) / 10}% in 24h`,
      "The last day has been fairly calm. Calm is not the same as safe.",
      0,
    );
  }
  const direction = change >= 0 ? "up" : "down";
  return reason(
    "price",
    "info",
    `Price is ${direction} ${rounded}% in 24h`,
    "A normal day can still move. This size of move is not, by itself, a strong warning.",
    0,
  );
}

export function scoreToken(input: ScoreInput): ScoreResult {
  const now = input.now ?? Date.now();
  const scope = input.scope ?? "full";
  const known = recognizedToken(input.mint);
  const reasons: Reason[] = [];
  const market = input.market;
  const onchain = holdersFromMarket(input.onchain, market);

  if (known) {
    reasons.push(
      reason("recognized", "info", `This is ${known.name} (${known.symbol})`, known.note, 0),
    );
  }

  if (!onchain) {
    reasons.push(
      reason(
        "chain-pending",
        "info",
        "Still reading the token on Solana",
        "Minting and freezing come from the blockchain. Those facts are not in yet.",
        0,
      ),
    );
    if (scope === "full") {
      const fallback = resolveHolders(null, market);
      if (fallback.source === "coingecko") {
        reasons.push(
          concentration(
            fallback.holders,
            Boolean(known),
            !known && isVeryNewToken(input.mint, market, now),
            market?.pools?.map((pool) => pool.address) ?? [],
          ),
        );
      }
    }
  } else if (!onchain.found || !onchain.isMint) {
    reasons.push(
      reason(
        "not-a-mint",
        "warn",
        "This address is not a token mint",
        "A mint is the coin's own address. This might be a pool, a wallet, or a typo. We can't judge it as a coin until we find the mint.",
        0,
      ),
    );
  } else {
    if (onchain.mintAuthority) {
      reasons.push(
        known
          ? reason(
              "mint-authority",
              "good",
              "The company behind this coin can issue more",
              `${known.note} That is how this coin is meant to work. It is different from a stranger creating coins in secret.`,
              POINTS.mintAuthorityKnown,
            )
          : reason(
              "mint-authority",
              "bad",
              "The creator can still mint more coins",
              "Minting means creating new coins. If someone can mint more, your share of the supply can shrink and the price can drop.",
              POINTS.mintAuthority,
            ),
      );
    } else {
      reasons.push(
        reason(
          "mint-authority",
          "good",
          "No one can mint more coins",
          "The switch that creates new coins is off. The supply of this token can't be increased that way.",
          0,
        ),
      );
    }

    if (onchain.freezeAuthority) {
      reasons.push(
        known
          ? reason(
              "freeze-authority",
              "good",
              "The company behind this coin can freeze specific wallets",
              "That power is part of how this known coin is run, usually against stolen funds. It does not mean your coins are frozen.",
              POINTS.freezeAuthorityKnown,
            )
          : reason(
              "freeze-authority",
              "bad",
              "The creator can freeze wallets",
              "A freeze can stop coins in a wallet from moving. If that happens, you may be unable to sell.",
              POINTS.freezeAuthority,
            ),
      );
    } else {
      reasons.push(
        reason(
          "freeze-authority",
          "good",
          "No one can freeze wallets",
          "There is no freeze switch on this token. A creator can't lock your coins in place with one.",
          0,
        ),
      );
    }

    const ext = onchain.extensions;
    if (ext.nonTransferable) {
      reasons.push(
        reason(
          "non-transferable",
          "bad",
          "These coins cannot be sent to anyone else",
          "If a coin can't be transferred, you may be unable to sell it or move it to another wallet.",
          POINTS.nonTransferable,
        ),
      );
    }
    if (ext.permanentDelegate) {
      reasons.push(
        reason(
          "permanent-delegate",
          "bad",
          "Someone can move coins out of any wallet",
          "A permanent delegate is allowed to take coins without the holder's signature. That can empty a wallet.",
          POINTS.permanentDelegate,
        ),
      );
    }
    if (ext.pausable) {
      reasons.push(
        reason(
          "pausable",
          "bad",
          "Someone can pause all transfers",
          "If transfers are paused, buying and selling stop until they turn it back on.",
          POINTS.pausable,
        ),
      );
    }
    if (ext.defaultFrozen) {
      reasons.push(
        reason(
          "default-frozen",
          "bad",
          "New wallets start frozen",
          "A new holder may be unable to move coins until someone unfreezes them.",
          POINTS.defaultFrozen,
        ),
      );
    }
    if (ext.transferFeeBps != null && ext.transferFeeBps > 0) {
      const pct = ext.transferFeeBps / 100;
      const high = ext.transferFeeBps > 500;
      reasons.push(
        reason(
          "transfer-fee",
          high ? "bad" : "warn",
          `A ${trimPct(pct)}% fee is taken every time coins move`,
          "This fee comes out when coins transfer, including many sells. You receive less than the amount you send.",
          high ? POINTS.transferFeeHigh : POINTS.transferFee,
        ),
      );
    }
    if (ext.transferHook) {
      reasons.push(
        reason(
          "transfer-hook",
          "warn",
          "Every transfer runs an extra program",
          "That extra program can block a sale, delay it, or take a cut. You can't see what it will do just from the price.",
          POINTS.transferHook,
        ),
      );
    }
    if (ext.mintCloseAuthority && !known) {
      reasons.push(
        reason(
          "mint-close",
          "warn",
          "Someone can close this token",
          "A close authority can shut the mint account. That is unusual for a coin people are meant to hold.",
          POINTS.mintClose,
        ),
      );
    }

    const risky =
      ext.nonTransferable ||
      ext.permanentDelegate ||
      ext.pausable ||
      ext.defaultFrozen ||
      ext.transferHook ||
      (ext.transferFeeBps != null && ext.transferFeeBps > 0);
    if (!risky) {
      reasons.push(
        reason(
          "extensions",
          "good",
          onchain.program === "token2022"
            ? "No risky extra rules are turned on"
            : "No extra rules can block a sale",
          onchain.program === "token2022"
            ? "This uses Solana's newer token program. The risky extras (a transfer fee, a hook, a freeze-by-default, or a delegate who can take coins) are off."
            : "This is a standard Solana token. There is no hidden fee or extra program attached to each transfer.",
          0,
        ),
      );
    }

    if (scope === "full") {
      reasons.push(
        concentration(
          onchain.holders,
          Boolean(known),
          !known && isVeryNewToken(input.mint, market, now),
          market?.pools?.map((pool) => pool.address) ?? [],
        ),
      );
    }
  }

  if (!market) {
    reasons.push(
      reason(
        "market-pending",
        "info",
        "Still checking price and trading pools",
        "Price, liquidity, and age come from CoinGecko. They are not in yet, so this is an early read.",
        0,
      ),
    );
  } else if (!market.available) {
    if (market.reason === "NO_API_KEY") {
      reasons.push(
        reason(
          "market-key",
          "info",
          "Price and trading pools aren't in this check",
          "Those numbers come from CoinGecko, and they aren't available right now. This look is only from the blockchain.",
          0,
        ),
      );
    } else if (market.reason === "NOT_FOUND") {
      reasons.push(
        reason(
          "no-pool",
          "warn",
          "CoinGecko has no trading pool for this coin yet",
          "It may be brand new, already dead, or not a coin people can trade. Without a pool, selling can be impossible.",
          POINTS.noPool,
        ),
      );
    } else if (market.reason === "RATE_LIMIT") {
      reasons.push(
        reason(
          "market-rate",
          "info",
          "CoinGecko is busy, so market numbers are missing",
          "Try again in a minute. The blockchain checks above do not depend on this.",
          0,
        ),
      );
    } else {
      reasons.push(
        reason(
          "market-down",
          "info",
          "Market data didn't load",
          market.message || "CoinGecko didn't answer. Try the check again in a moment.",
          0,
        ),
      );
    }
  } else {
    if (market.honeypot) {
      reasons.push(
        reason(
          "honeypot",
          "bad",
          "You may not be able to sell",
          "CoinGecko flagged this coin as a honeypot. That means a buy can go through and a sell can fail. Treat it as a stop sign.",
          POINTS.honeypot,
        ),
      );
    }

    if (market.sellTaxPct != null && market.sellTaxPct > 10) {
      const high = market.sellTaxPct >= 50;
      reasons.push(
        reason(
          "sell-tax",
          high ? "bad" : "warn",
          `About ${Math.round(market.sellTaxPct)}% is taken when you sell`,
          high
            ? "A fee this large can leave you with little or nothing when you try to sell."
            : "A fee above 10% comes out of what you receive. The price on screen is not what you keep.",
          high ? POINTS.sellTaxHigh : POINTS.sellTax,
        ),
      );
    }

    if (market.buyTaxPct != null && market.buyTaxPct > 10) {
      reasons.push(
        reason(
          "buy-tax",
          "warn",
          `About ${Math.round(market.buyTaxPct)}% is taken when you buy`,
          "You receive fewer coins than the price suggests, because a fee is taken on the way in.",
          POINTS.sellTax,
        ),
      );
    }

    const trade = market.trade;
    const heavyDay = trade && trade.sells24h >= 25 && trade.sells24h > trade.buys24h * 2.5 && trade.sellers24h > trade.buyers24h;
    const heavyHour = trade && trade.sells1h >= 15 && trade.sells1h > trade.buys1h * 3;
    if (heavyDay || heavyHour) {
      reasons.push(
        reason(
          "sell-pressure",
          "warn",
          heavyHour && !heavyDay ? "Selling picked up in the last hour" : "Far more people are selling than buying",
          "When sells dwarf buys, the price often keeps falling. Look at whether anyone is still buying.",
          POINTS.sellPressure,
        ),
      );
    }

    const traders = trade?.traders24h ?? 0;
    if (
      market.liquidityUsd != null &&
      market.liquidityUsd > 0 &&
      market.liquidityUsd < 200_000 &&
      market.volume24hUsd != null &&
      market.volume24hUsd / market.liquidityUsd >= 30 &&
      traders > 0 &&
      traders < 25
    ) {
      reasons.push(
        reason(
          "wash",
          "warn",
          "Trading looks strangely busy for the size of this pool",
          "A lot of volume from very few people can be the same coins traded back and forth. That activity can vanish.",
          POINTS.washVolume,
        ),
      );
    }

    if (market.lpLock === "locked") {
      reasons.push(
        reason(
          "lp-locked",
          "good",
          "The trading money is locked or burned",
          "Locked or burned liquidity is harder for the creator to pull out all at once. It can still fall in value.",
          0,
        ),
      );
    } else if (market.lpLock === "unlocked" && isVeryNewToken(input.mint, market, now)) {
      reasons.push(
        reason(
          "lp-unlocked",
          "warn",
          "The people who added the trading money could take it back",
          "On a new coin, an unlocked pool means the money you would sell into can disappear.",
          POINTS.unlockedLp,
        ),
      );
    }

    if (market.liquidityChange7dPct != null && market.liquidityChange7dPct <= -40) {
      const severe = market.liquidityChange7dPct <= -70;
      reasons.push(
        reason(
          "liquidity-drain",
          severe ? "bad" : "warn",
          `The money in the pool fell about ${Math.round(Math.abs(market.liquidityChange7dPct))}% this week`,
          "Less money in the pool means selling gets harder and the price can gap down.",
          severe ? POINTS.liquidityDrain : POINTS.sellTax,
        ),
      );
    }

    if (market.priceChange7dPct != null && market.priceChange7dPct <= -30) {
      reasons.push(
        reason(
          "price-7d",
          market.priceChange7dPct <= -60 ? "bad" : "warn",
          `The price fell about ${Math.round(Math.abs(market.priceChange7dPct))}% this week`,
          "A week-long slide is a sign people have been leaving, not a one-hour wobble.",
          market.priceChange7dPct <= -60 ? POINTS.priceCrash : POINTS.priceDrop,
        ),
      );
    }

    if (market.holderChange7dPct != null && market.holderChange7dPct <= -30) {
      reasons.push(
        reason(
          "holders-down",
          "warn",
          `The number of holders fell about ${Math.round(Math.abs(market.holderChange7dPct))}% this week`,
          "Fewer wallets holding the coin often means people are getting out.",
          POINTS.sellPressure,
        ),
      );
    }

    if (market.coingeckoCoinId && market.poolCreatedAt && !isVeryNewToken(input.mint, market, now)) {
      reasons.push(
        reason(
          "listed",
          "good",
          "This coin is listed on CoinGecko and is not brand new",
          "A listing and some trading history are a small plus. They do not make a coin safe.",
          0,
        ),
      );
    }

    if (market.liquidityUsd == null) {
      reasons.push(
        reason(
          "liquidity-unknown",
          "info",
          "Liquidity wasn't included in the market data",
          "Without it, we can't tell how easy it is to sell.",
          0,
        ),
      );
    } else {
      reasons.push(liquidityReason(market.liquidityUsd));
    }

    if (market.poolCreatedAt) {
      const age = ageReason(market.poolCreatedAt, now, Boolean(known));
      if (age) reasons.push(age);
    }
    else if (scope === "full") {
      reasons.push(
        reason(
          "age-unknown",
          "info",
          "We couldn't tell when trading started",
          "CoinGecko didn't include a pool creation time for this coin.",
          0,
        ),
      );
    }

    if (market.priceChange24hPct != null) reasons.push(priceReason(market.priceChange24hPct));

    if (
      market.volume24hUsd != null &&
      market.volume24hUsd < 1_000 &&
      market.liquidityUsd != null &&
      market.liquidityUsd < 100_000
    ) {
      reasons.push(
        reason(
          "volume",
          "warn",
          "Very few people traded this in the last day",
          "Low trading on a thin pool means you might not find a buyer at the price you see.",
          POINTS.thinVolume,
        ),
      );
    }

    if (
      market.marketCapUsd != null &&
      market.fdvUsd != null &&
      market.marketCapUsd > 0 &&
      market.fdvUsd > market.marketCapUsd * 20
    ) {
      reasons.push(
        reason(
          "fdv",
          "warn",
          "The value of the full supply is far above today's market",
          "Fully diluted value is the price times every coin that exists. When it dwarfs the market size, more coins may still reach the market and push the price down.",
          POINTS.fdvGap,
        ),
      );
    }

    if (market.developerHoldingPct != null && market.developerHoldingPct >= 20 && !known) {
      const high = market.developerHoldingPct >= 50;
      reasons.push(
        reason(
          "dev-holding",
          high ? "bad" : "warn",
          `The creator's wallets still hold about ${roundPct(market.developerHoldingPct)}`,
          "If the creator sells that pile, the price can drop fast. There is nothing that forces them to keep holding.",
          high ? POINTS.devHoldingHigh : POINTS.devHolding,
        ),
      );
    }
  }

  const selected = selectReasons(reasons);
  const points = reasons.reduce((total, item) => total + item.points, 0);
  const chainReady = Boolean(onchain?.found && onchain.isMint);
  const marketReady = Boolean(market?.available);
  const waiting = !input.onchain || !input.market;
  const partial = waiting || !chainReady || !marketReady;
  const confidence: ScoreResult["confidence"] = chainReady && marketReady ? "high" : chainReady || marketReady ? "medium" : "low";

  let verdict: ScoreResult["verdict"] = "red";
  if (points <= POINTS.greenMax) verdict = "green";
  else if (points <= POINTS.yellowMax) verdict = "yellow";

  return {
    verdict,
    points,
    summary: summaryFor(verdict, waiting, partial, known?.name ?? null),
    reasons: selected,
    confidence,
    partial,
    waiting,
    recognized: known,
  };
}

function trimPct(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return String(rounded);
}

function summaryFor(verdict: ScoreResult["verdict"], waiting: boolean, partial: boolean, knownName: string | null): string {
  if (waiting && verdict === "green") {
    return "So far, nothing major jumped out. This can change when the rest of the data arrives.";
  }
  if (waiting && verdict === "yellow") {
    return "Something already deserves a careful look, and the rest of the data is still arriving.";
  }
  if (waiting) {
    return "This already looks high risk, and the rest of the data is still arriving.";
  }
  if (verdict === "green" && knownName && !partial) {
    return `This is ${knownName}, a widely used token. Nothing unusual jumped out. This is still not a guarantee.`;
  }
  if (verdict === "green" && partial) {
    return "From what we could read, nothing major jumped out. Part of the picture is missing, so this is not a full check.";
  }
  if (verdict === "green") {
    return "Nothing major jumped out. Read the details below. This is still not a guarantee.";
  }
  if (verdict === "yellow") {
    return "There is at least one thing that can cost you money. Read the reasons before you decide.";
  }
  return "This looks high risk. Coins with these warning signs are where people often lose money.";
}

export function verdictLabel(verdict: ScoreResult["verdict"]): string {
  if (verdict === "green") return "Looks okay";
  if (verdict === "yellow") return "Be careful";
  return "High risk";
}
