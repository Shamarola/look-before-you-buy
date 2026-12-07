import { allowRequest, clientIp, json, rateLimited } from "@/lib/http";
import { isPubkey } from "@/lib/parse-mint";
import { loadTokenIdentity } from "@/lib/load-token-identity";
import type { TokenIdentity } from "@/lib/token-identity";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ mint: string }> }) {
  const { mint } = await context.params;
  const address = decodeURIComponent(mint);
  if (!isPubkey(address)) {
    return json({ ok: false, error: "bad-address", message: "That isn't a Solana address.", identity: emptyIdentity() }, 400, 0);
  }
  if (!(await allowRequest(clientIp(request), 40, 60_000, "check"))) return rateLimited();
  const started = Date.now();
  try {
    const identity = await loadTokenIdentity(address);
    return json({ ok: true, tookMs: Date.now() - started, identity }, 200, 90);
  } catch {
    return json({ ok: false, tookMs: Date.now() - started, identity: emptyIdentity() }, 200, 0);
  }
}

function emptyIdentity(): TokenIdentity {
  return { name: null, symbol: null, imageUrl: null };
}
