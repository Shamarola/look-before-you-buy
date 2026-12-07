import { ImageResponse } from "next/og";
import { headers } from "next/headers";
import { allowRequest, clientIp, RATE_LIMIT_MESSAGE } from "@/lib/http";
import { isPubkey } from "@/lib/parse-mint";
import { sanitizeTokenText } from "@/lib/sanitize";
import { loadShareCard } from "@/lib/share-card";
import type { ShareCard } from "@/lib/share";

export const runtime = "nodejs";
export const alt = "Spot the Sucker verdict card";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const PILL = {
  green: { bg: "#145c3a", fg: "#d8ffe9" },
  yellow: { bg: "#6a4a10", fg: "#ffe7b8" },
  red: { bg: "#6e2a2a", fg: "#ffd0cb" },
} as const;

function clip(value: string, max: number): string {
  return sanitizeTokenText(value, max) || "";
}

function shortAddress(value: string): string {
  return value.length > 12 ? `${value.slice(0, 4)}…${value.slice(-4)}` : value;
}

export default async function Image({ params }: { params: Promise<{ mint: string }> }) {
  const { mint } = await params;
  const address = decodeURIComponent(mint);
  if (!isPubkey(address)) {
    return Response.json(
      { ok: false, error: "bad-address", message: "That isn't a Solana address." },
      { status: 400, headers: { "cache-control": "no-store" } },
    );
  }
  const requestHeaders = await headers();
  const request = new Request("https://spot-the-sucker.vercel.app", { headers: requestHeaders });
  if (!(await allowRequest(clientIp(request), 20, 60_000, "og"))) {
    return Response.json(
      { ok: false, error: "rate", message: RATE_LIMIT_MESSAGE },
      { status: 429, headers: { "cache-control": "no-store", "retry-after": "60" } },
    );
  }
  let card: ShareCard;
  try {
    card = await loadShareCard(address);
  } catch {
    card = { ok: false, mint: address, name: null, symbol: null, verdict: null, verdictLabel: null, score: null, flags: [] };
  }
  return new ImageResponse(<Card card={card} />, {
    ...size,
    headers: { "cache-control": "public, max-age=90, s-maxage=90" },
  });
}

function Card({ card }: { card: ShareCard }) {
  const title = clip(card.name || "This token", 32);
  const ticker = card.symbol ? `$${clip(card.symbol.replace(/^\$/, ""), 12)}` : shortAddress(card.mint);
  const pill = card.verdict && card.verdictLabel ? PILL[card.verdict] : null;
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: "linear-gradient(160deg, #1a1033 0%, #2b1a5c 48%, #3b2378 100%)",
        color: "#f7f4ff",
        padding: "64px 72px",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", fontSize: 32, color: "#c4b5fd" }}>Spot the Sucker</div>
        <div style={{ display: "flex", fontSize: 26, color: "#ddd4f7" }}>Data: CoinGecko</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 68, lineHeight: 1 }}>{title}</div>
            <div style={{ display: "flex", marginTop: 14, fontSize: 40, color: "#c4b5fd" }}>{ticker}</div>
          </div>
          {pill && card.verdictLabel ? (
            <div
              style={{
                display: "flex",
                background: pill.bg,
                color: pill.fg,
                fontSize: 32,
                fontWeight: 700,
                padding: "16px 28px",
                borderRadius: 999,
              }}
            >
              {card.verdictLabel}
            </div>
          ) : (
            <div style={{ display: "flex", fontSize: 32, color: "#ddd4f7" }}>Check</div>
          )}
        </div>
        {card.score != null ? (
          <div style={{ display: "flex", marginTop: 28, fontSize: 36 }}>Risk score {card.score}/100</div>
        ) : (
          <div style={{ display: "flex", marginTop: 28, fontSize: 32, color: "#ddd4f7" }}>
            Check this token before you buy.
          </div>
        )}
        <div style={{ display: "flex", flexDirection: "column", marginTop: 8 }}>
          {card.flags.slice(0, 3).map((flag) => (
            <div key={flag} style={{ display: "flex", marginTop: 10, fontSize: 26, color: "#ddd4f7" }}>
              {clip(flag, 90)}
            </div>
          ))}
        </div>
      </div>
      <div style={{ display: "flex", fontSize: 26, color: "#ddd4f7" }}>{"Don't be the sucker."}</div>
    </div>
  );
}
