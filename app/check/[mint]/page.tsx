import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CheckExperience } from "@/components/check-experience";
import { shortAddress } from "@/lib/format";
import { isPubkey } from "@/lib/parse-mint";
import { recognizedToken } from "@/lib/recognized";

export async function generateMetadata({ params }: { params: Promise<{ mint: string }> }): Promise<Metadata> {
  const { mint } = await params;
  const address = decodeURIComponent(mint);
  if (!isPubkey(address)) notFound();
  const known = isPubkey(address) ? recognizedToken(address) : null;
  const label = known ? `${known.name} ($${known.symbol})` : isPubkey(address) ? shortAddress(address) : "Token";
  const title = `${label} check`;
  const description = known
    ? `Check $${known.symbol} on Spot the Sucker before you buy. Don't be the sucker.`
    : "Check this Solana token on Spot the Sucker before you buy. Don't be the sucker.";
  return {
    title,
    description,
    openGraph: {
      title: `${title} · Spot the Sucker`,
      description,
      type: "website",
      url: `/check/${address}`,
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} · Spot the Sucker`,
      description,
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
  const address = decodeURIComponent(mint);
  if (!isPubkey(address)) notFound();
  const query = await searchParams;
  const lookup = query.lookup === "pool" ? "pool" : query.lookup === "auto" ? "auto" : "token";
  return <CheckExperience address={address} lookup={lookup} />;
}
