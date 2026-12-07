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
          background: "linear-gradient(160deg, #1a1033 0%, #2b1a5c 50%, #3b2378 100%)",
          color: "#f7f4ff",
          padding: "72px",
        }}
      >
        <div style={{ display: "flex", fontSize: 32, color: "#c4b5fd" }}>Spot the Sucker</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 72, lineHeight: 1 }}>Spot the Sucker.</div>
          <div style={{ marginTop: 12, fontSize: 64, lineHeight: 1, color: "#c4b5fd" }}>Don&apos;t be the sucker.</div>
        </div>
        <div style={{ fontSize: 28, color: "#ddd4f7" }}>Check any Solana token before you buy. Data provided by CoinGecko.</div>
      </div>
    ),
    { ...size },
  );
}
