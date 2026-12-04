import { allowRequest, clientIp, json } from "@/lib/http";
import { loadMarket } from "@/lib/market";
import { isPubkey } from "@/lib/parse-mint";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ mint: string }> }) {
  if (!allowRequest(clientIp(request))) {
    return json({ ok: false, error: "rate", message: "Too many checks. Wait a minute and try again." }, 429, 0);
  }
  const { mint } = await context.params;
  const address = decodeURIComponent(mint);
  if (!isPubkey(address)) {
    return json({ ok: false, error: "bad-address", message: "That isn't a Solana address." }, 400, 0);
  }
  const lookup = new URL(request.url).searchParams.get("lookup") === "pool" ? "pool" : "token";
  const payload = await loadMarket(address, lookup);
  const ok = payload.ok || payload.market.reason === "NO_API_KEY" || payload.market.reason === "NOT_FOUND";
  return json(payload, ok ? 200 : 502, payload.ok ? 45 : 0);
}
