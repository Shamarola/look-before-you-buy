import type { Metadata } from "next";
import { ReportView } from "@/components/report-view";
import { EXAMPLE_MINT, exampleMarket, exampleOnchain } from "@/lib/example-risk";

const NOW = Date.UTC(2026, 11, 4, 18, 0, 0);

export const metadata: Metadata = {
  title: "What high risk looks like",
  description: "A made-up Spot the Sucker result, so you can see a high-risk token check.",
  robots: { index: false },
};

export default function RiskyExamplePage() {
  return (
    <ReportView
      mode="example"
      mint={EXAMPLE_MINT}
      onchain={exampleOnchain()}
      market={exampleMarket(NOW)}
      now={NOW}
    />
  );
}
