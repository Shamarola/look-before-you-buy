"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { readRecent, type RecentCheck } from "@/lib/recent";
import { shortAddress } from "@/lib/format";

const DOT: Record<RecentCheck["verdict"], string> = {
  green: "bg-okay",
  yellow: "bg-care",
  red: "bg-risk",
};

export function RecentChecks() {
  const [items, setItems] = useState<RecentCheck[] | null>(null);

  useEffect(() => {
    setItems(readRecent());
  }, []);

  if (!items || items.length === 0) return null;

  return (
    <section className="mt-6" aria-label="Recent checks">
      <h2 className="text-sm font-medium text-muted">Recent checks on this device</h2>
      <ul className="mt-2 flex flex-wrap gap-2">
        {items.map((item) => (
          <li key={item.mint}>
            <Link
              href={`/check/${item.mint}`}
              className="inline-flex min-h-10 items-center gap-2 rounded-full border border-line bg-card px-3 text-sm hover:border-ink"
            >
              <span className={`h-2.5 w-2.5 rounded-full ${DOT[item.verdict]}`} aria-hidden="true" />
              <span className="font-medium">{item.symbol || shortAddress(item.mint)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
