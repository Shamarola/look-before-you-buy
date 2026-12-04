import type { Metadata } from "next";
import { WalletScreen } from "@/components/wallet-scan";

export const metadata: Metadata = {
  title: "Scan my wallet",
  description: "Connect Phantom and get a quick safety read on the Solana tokens you already hold.",
};

export default function WalletPage() {
  return <WalletScreen />;
}
