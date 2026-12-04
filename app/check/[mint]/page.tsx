import type { Metadata } from "next";
import { CheckExperience } from "@/components/check-experience";
import { isPubkey } from "@/lib/parse-mint";
import { shortAddress } from "@/lib/format";

export async function generateMetadata({ params }: { params: Promise<{ mint: string }> }): Promise<Metadata> {
  const { mint } = await params;
  const address = decodeURIComponent(mint);
  const label = isPubkey(address) ? shortAddress(address) : "Token";
  return {
    title: `${label} check`,
    description: "Spot the Sucker — check this Solana token before you buy.",
    openGraph: {
      title: `${label} check · Spot the Sucker`,
      description: "Check this Solana token before you buy.",
    },
  };
}

export default async function CheckPage({
  params,
  searchParams,
}: {
  params: Promise<{ mint: string }>;
  searchParams: Promise<{ lookup?: string }>;
}) {
  const { mint } = await params;
  const query = await searchParams;
  const lookup = query.lookup === "pool" ? "pool" : query.lookup === "auto" ? "auto" : "token";
  return <CheckExperience address={decodeURIComponent(mint)} lookup={lookup} />;
}
