import { cached } from "@/lib/cache";
import { onchainCacheTtlMs } from "@/lib/holder-rpc";
import { allowRequest, clientIp, json, rateLimited } from "@/lib/http";
import { isPubkey } from "@/lib/parse-mint";
import { getConnection, readMint } from "@/lib/solana";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ mint: string }> }) {
  const { mint } = await context.params;
  const address = decodeURIComponent(mint);
  if (!isPubkey(address)) {
    return json({ ok: false, error: "bad-address", message: "That isn't a Solana address." }, 400, 0);
  }
  if (!(await allowRequest(clientIp(request), 40, 60_000, "check"))) return rateLimited();
  const started = Date.now();
  try {
    const facts = await cached(`onchain:${address}`, (value) => onchainCacheTtlMs(value.holders), () => readMint(getConnection(), address));
    return json({ ok: true, tookMs: Date.now() - started, facts }, 200, 90);
  } catch {
    return json(
      { ok: false, error: "rpc", message: "Solana didn't answer. The network may be busy. Try again." },
      502,
      0,
    );
  }
}
