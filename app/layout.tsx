import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Plus_Jakarta_Sans } from "next/font/google";
import { CurrencyProvider } from "@/components/currency";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL("https://spot-the-sucker.vercel.app"),
  title: {
    default: "Spot the Sucker",
    template: "%s · Spot the Sucker",
  },
  description: "Check any Solana token before you buy. A plain-language green, yellow, or red safety check using CoinGecko and Solana.",
  applicationName: "Spot the Sucker",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/favicon.svg" },
  openGraph: {
    title: "Spot the Sucker",
    description: "Check any Solana token before you buy.",
    type: "website",
    siteName: "Spot the Sucker",
  },
  twitter: {
    card: "summary",
    title: "Spot the Sucker",
    description: "Check any Solana token before you buy.",
  },
};

export const viewport: Viewport = {
  themeColor: "#1a1033",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="en" className={jakarta.variable} nonce={nonce}>
      <body className="font-sans text-ink antialiased">
        <a className="skip-link" href="#content">
          Skip to content
        </a>
        <CurrencyProvider>
          <SiteHeader />
          <div id="content">{children}</div>
          <SiteFooter />
        </CurrencyProvider>
      </body>
    </html>
  );
}
