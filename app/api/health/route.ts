import { cgConfig } from "@/lib/coingecko";
import { json } from "@/lib/http";
import { rpcUrl } from "@/lib/solana";

export const dynamic = "force-dynamic";

export async function GET() {
  const cg = cgConfig();
  let rpcHost = "unknown";
  try {
    rpcHost = new URL(rpcUrl()).host;
  } catch {
    rpcHost = "invalid";
  }
  return json(
    {
      ok: true,
      app: "spot-the-sucker",
      coingecko: {
        configured: cg.configured,
        tier: cg.tier,
        tierName: cg.tierName,
        host: new URL(cg.base).host,
        header: cg.header,
        topHolders: cg.tryTopHolders,
      },
      solana: { host: rpcHost },
    },
    200,
    0,
  );
}
