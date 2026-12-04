import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ mint: string }> }) {
  const { mint } = await params;
  const address = decodeURIComponent(mint);
  const short = address.length > 12 ? `${address.slice(0, 4)}…${address.slice(-4)}` : address;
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
        <div style={{ display: "flex", fontSize: 36 }}>Spot the Sucker</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 84, lineHeight: 1 }}>Check this token</div>
          <div style={{ marginTop: 24, fontSize: 40, color: "#3a342c" }}>{short}</div>
        </div>
        <div style={{ fontSize: 28, color: "#3a342c" }}>Check any Solana token before you buy.</div>
      </div>
    ),
    { ...size },
  );
}
