import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Spot the Sucker. Check any Solana token before you buy.";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#f3eee4",
          color: "#1c1915",
          padding: "72px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div
            style={{
              width: 72,
              height: 72,
              borderRadius: 18,
              background: "#1c1915",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#f6f1e7",
              fontSize: 36,
            }}
          >
            S
          </div>
          <div style={{ display: "flex", fontSize: 32 }}>Spot the Sucker</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 76, lineHeight: 1, letterSpacing: -1 }}>Paste a coin.</div>
          <div style={{ fontSize: 76, lineHeight: 1.05, letterSpacing: -1 }}>Get a straight answer.</div>
        </div>
        <div style={{ fontSize: 28, color: "#3a342c" }}>Check any Solana token before you buy. Data provided by CoinGecko.</div>
      </div>
    ),
    { ...size },
  );
}
