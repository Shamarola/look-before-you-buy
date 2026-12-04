import type { VerdictLevel } from "./types";

export type RecentCheck = {
  mint: string;
  symbol: string | null;
  name: string | null;
  verdict: VerdictLevel;
  at: number;
};

const KEY = "sts-recent";

export function readRecent(): RecentCheck[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(KEY) || "[]") as RecentCheck[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => item && typeof item.mint === "string").slice(0, 8);
  } catch {
    return [];
  }
}

export function rememberCheck(item: RecentCheck) {
  const next = [item, ...readRecent().filter((row) => row.mint !== item.mint)].slice(0, 8);
  window.localStorage.setItem(KEY, JSON.stringify(next));
}
