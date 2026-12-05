import { describe, expect, it } from "vitest";
import { exampleMarket, exampleOnchain, EXAMPLE_MINT } from "./example-risk";
import { cardFromScore, shareText, topFlags, xIntentUrl } from "./share";
import { scoreToken } from "./scoring";

const NOW = Date.UTC(2026, 11, 4, 18, 0, 0);

describe("share text", () => {
  it("writes the verdict line for X", () => {
    expect(shareText({ symbol: "JUP", verdict: "Looks okay", score: 12 })).toBe(
      "I checked $JUP on Spot the Sucker: Looks okay (12/100). Don't be the sucker.",
    );
    expect(shareText({ symbol: "$BONK", verdict: "Be careful", score: 48.4 })).toBe(
      "I checked $BONK on Spot the Sucker: Be careful (48/100). Don't be the sucker.",
    );
    expect(shareText({ name: "Moonbag", verdict: "High risk", score: 136 })).toBe(
      "I checked Moonbag on Spot the Sucker: High risk (100/100). Don't be the sucker.",
    );
    expect(shareText({ verdict: "High risk", score: 80 })).toBe(
      "I checked this token on Spot the Sucker: High risk (80/100). Don't be the sucker.",
    );
  });

  it("builds an X intent with the text and the check url", () => {
    const text = shareText({ symbol: "JUP", verdict: "Looks okay", score: 12 });
    const url = "https://spot-the-sucker.vercel.app/check/JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN";
    const intent = xIntentUrl(text, url);
    expect(intent.startsWith("https://x.com/intent/post?")).toBe(true);
    const params = new URL(intent).searchParams;
    expect(params.get("text")).toBe(text);
    expect(params.get("url")).toBe(url);
  });

  it("fills a share card from a real score, with a fallback when scoring failed", () => {
    const score = scoreToken({
      mint: EXAMPLE_MINT,
      onchain: exampleOnchain(),
      market: exampleMarket(NOW),
      now: NOW,
    });
    const card = cardFromScore(EXAMPLE_MINT, "Moonbag", "$MOON", score);
    expect(card.ok).toBe(true);
    expect(card.symbol).toBe("MOON");
    expect(card.verdict).toBe("red");
    expect(card.verdictLabel).toBe("High risk");
    expect(card.score).toBeGreaterThanOrEqual(70);
    expect(card.score).toBeLessThanOrEqual(100);
    expect(card.flags.length).toBeGreaterThanOrEqual(2);
    expect(card.flags.length).toBeLessThanOrEqual(3);
    expect(topFlags(score.reasons).every((flag) => flag.length > 0)).toBe(true);

    const empty = cardFromScore(EXAMPLE_MINT, null, null, null);
    expect(empty.ok).toBe(false);
    expect(empty.score).toBeNull();
    expect(empty.flags).toEqual([]);
  });
});
