import { allowRequest, clientIp, json } from "@/lib/http";
import { isPubkey } from "@/lib/parse-mint";
import { getConnection, readMint } from "@/lib/solana";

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
  const started = Date.now();
  try {
    const facts = await readMint(getConnection(), address);
    return json({ ok: true, tookMs: Date.now() - started, facts }, 200, 45);
  } catch {
    return json(
      { ok: false, error: "rpc", message: "Solana didn't answer. The network may be busy. Try again." },
      502,
      0,
    );
  }
}
