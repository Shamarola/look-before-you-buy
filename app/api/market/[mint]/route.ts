import { allowRequest, clientIp, json, rateLimited } from "@/lib/http";
import { scrubMessage } from "@/lib/public-error";
import { loadMarket } from "@/lib/market";
import { isPubkey } from "@/lib/parse-mint";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ mint: string }> }) {
  const { mint } = await context.params;
  const address = decodeURIComponent(mint);
  if (!isPubkey(address)) {
    return json({ ok: false, error: "bad-address", message: "That isn't a Solana address." }, 400, 0);
  }
  if (!(await allowRequest(clientIp(request), 40, 60_000, "check"))) return rateLimited();
  const lookup = new URL(request.url).searchParams.get("lookup") === "pool" ? "pool" : "token";
  const payload = await loadMarket(address, lookup);
  if (payload.market.message) {
    payload.market.message = scrubMessage(payload.market.message, "Market data didn't load. Try again in a moment.");
  }
  const ok = payload.ok || payload.market.reason === "NO_API_KEY" || payload.market.reason === "NOT_FOUND";
  return json(payload, ok ? 200 : 502, payload.ok ? 90 : 0);
}
