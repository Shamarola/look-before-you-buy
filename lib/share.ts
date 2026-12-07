import { sanitizeTokenText } from "./sanitize";
import { displayRiskScore, verdictLabel } from "./scoring";
import type { Reason, ScoreResult, VerdictLevel } from "./types";

export type ShareCard = {
  ok: boolean;
  mint: string;
  name: string | null;
  symbol: string | null;
  verdict: VerdictLevel | null;
  verdictLabel: string | null;
  score: number | null;
  flags: string[];
};

export function shareText(input: {
  symbol?: string | null;
  name?: string | null;
  verdict: string;
  score: number;
}): string {
  const ticker = sanitizeTokenText((input.symbol || "").replace(/^\$/, ""), 16);
  const name = sanitizeTokenText(input.name, 48);
  const who = ticker ? `$${ticker}` : name || "this token";
  const score = Number.isFinite(input.score) ? Math.max(0, Math.min(100, Math.round(input.score))) : 0;
  return `I checked ${who} on Spot the Sucker: ${input.verdict} (${score}/100). Don't be the sucker.`;
}

export function xIntentUrl(text: string, url: string): string {
  const params = new URLSearchParams({ text, url });
  return `https://x.com/intent/post?${params.toString()}`;
}

export function topFlags(reasons: Pick<Reason, "severity" | "title">[], limit = 3): string[] {
  const flagged = reasons.filter((reason) => reason.severity === "bad" || reason.severity === "warn");
  const source = flagged.length > 0 ? flagged : reasons.filter((reason) => reason.severity === "good");
  return source
    .map((reason) => reason.title.trim())
    .filter(Boolean)
    .slice(0, limit);
}

export function cardFromScore(
  mint: string,
  name: string | null,
  symbol: string | null,
  score: ScoreResult | null,
): ShareCard {
  const cleanName = sanitizeTokenText(name, 48);
  const cleanSymbol = sanitizeTokenText(symbol?.replace(/^\$/, ""), 16);
  if (!score) {
    return { ok: false, mint, name: cleanName, symbol: cleanSymbol, verdict: null, verdictLabel: null, score: null, flags: [] };
  }
  return {
    ok: true,
    mint,
    name: cleanName,
    symbol: cleanSymbol,
    verdict: score.verdict,
    verdictLabel: verdictLabel(score.verdict),
    score: displayRiskScore(score.points),
    flags: topFlags(score.reasons).map((flag) => sanitizeTokenText(flag, 90) || "").filter(Boolean),
  };
}
