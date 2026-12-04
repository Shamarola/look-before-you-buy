import type { Metadata, Viewport } from "next";
import { Fraunces, Outfit } from "next/font/google";
import { CurrencyProvider } from "@/components/currency";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

const outfit = Outfit({ subsets: ["latin"], variable: "--font-outfit", display: "swap" });
const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", display: "swap" });

export const metadata: Metadata = {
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
  themeColor: "#f3eee4",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${outfit.variable} ${fraunces.variable}`}>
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
