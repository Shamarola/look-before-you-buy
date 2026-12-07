"use client";

import { useState } from "react";

const PALETTE = ["#0e6b3c", "#1d4e89", "#8a5a00", "#7a2f6b", "#9f2d22", "#0f6e6b", "#3f4c6b", "#6b3f1f"];

export function avatarColor(seed: string): string {
  let hash = 0;
  for (let index = 0; index < seed.length; index += 1) hash = (hash * 31 + seed.charCodeAt(index)) >>> 0;
  return PALETTE[hash % PALETTE.length];
}

export function TokenAvatar({
  mint,
  symbol,
  imageUrl,
}: {
  mint: string;
  symbol: string | null;
  imageUrl: string | null;
}) {
  const [failed, setFailed] = useState(false);
  const letter = (symbol || mint || "•").replace(/^\$/, "").slice(0, 1).toUpperCase() || "•";
  const src = imageUrl ? `/api/image?url=${encodeURIComponent(imageUrl)}` : null;
  if (src && !failed) {
    return (
      // Logos are proxied through our image route so the page CSP can stay on this origin.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt=""
        width={48}
        height={48}
        referrerPolicy="no-referrer"
        className="h-12 w-12 rounded-2xl bg-card object-cover"
        onError={() => setFailed(true)}
      />
    );
  }
  return (
    <div
      className="flex h-12 w-12 items-center justify-center rounded-2xl font-serif text-lg text-white"
      style={{ backgroundColor: avatarColor(mint || letter) }}
      aria-hidden="true"
    >
      {letter}
    </div>
  );
}
