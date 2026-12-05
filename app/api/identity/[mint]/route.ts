import { allowRequest, clientIp, json } from "@/lib/http";
import { isPubkey } from "@/lib/parse-mint";
import { loadTokenIdentity } from "@/lib/load-token-identity";
import type { TokenIdentity } from "@/lib/token-identity";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ mint: string }> }) {
  if (!allowRequest(clientIp(request))) {
    return json({ ok: false, error: "rate", message: "Too many checks. Wait a minute and try again." }, 429, 0);
  }
  const { mint } = await context.params;
  const address = decodeURIComponent(mint);
  if (!isPubkey(address)) {
    return json({ ok: false, identity: emptyIdentity() }, 400, 0);
  }
  const started = Date.now();
  try {
    const identity = await loadTokenIdentity(address);
    return json({ ok: true, tookMs: Date.now() - started, identity }, 200, 60);
  } catch {
    return json({ ok: false, tookMs: Date.now() - started, identity: emptyIdentity() }, 200, 0);
  }
}

function emptyIdentity(): TokenIdentity {
  return { name: null, symbol: null, imageUrl: null };
}
