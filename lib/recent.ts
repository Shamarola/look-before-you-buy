import type { VerdictLevel } from "./types";

export type RecentCheck = {
  mint: string;
  name: string | null;
  symbol: string | null;
  imageUrl: string | null;
  verdict: VerdictLevel;
  /** 0–100 display score, not the internal point total. */
  score: number;
  at: number;
};

export const RECENT_LIMIT = 25;
const KEY = "sts-recent";

const VERDICTS: VerdictLevel[] = ["green", "yellow", "red"];

function storageOrNull(storage?: Storage): Storage | null {
  if (storage) return storage;
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function textOrNull(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function parseRow(value: unknown): RecentCheck | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Partial<RecentCheck>;
  if (typeof row.mint !== "string" || row.mint.trim() === "") return null;
  if (row.verdict !== "green" && row.verdict !== "yellow" && row.verdict !== "red") return null;
  if (typeof row.score !== "number" || !Number.isFinite(row.score)) return null;
  if (typeof row.at !== "number" || !Number.isFinite(row.at)) return null;
  return {
    mint: row.mint.trim(),
    name: textOrNull(row.name),
    symbol: textOrNull(row.symbol)?.replace(/^\$/, "") ?? null,
    imageUrl: textOrNull(row.imageUrl),
    verdict: row.verdict,
    score: Math.max(0, Math.min(100, Math.round(row.score))),
    at: row.at,
  };
}

export function readRecent(storage?: Storage): RecentCheck[] {
  const target = storageOrNull(storage);
  if (!target) return [];
  try {
    const parsed = JSON.parse(target.getItem(KEY) || "[]") as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.map(parseRow).filter((row): row is RecentCheck => row !== null).slice(0, RECENT_LIMIT);
  } catch {
    return [];
  }
}

export function rememberCheck(item: RecentCheck, storage?: Storage): RecentCheck[] {
  const target = storageOrNull(storage);
  if (!target) return [];
  const row = parseRow(item);
  if (!row || !VERDICTS.includes(row.verdict)) return readRecent(target);
  const next = [row, ...readRecent(target).filter((existing) => existing.mint !== row.mint)].slice(0, RECENT_LIMIT);
  try {
    target.setItem(KEY, JSON.stringify(next));
  } catch {
    return readRecent(target);
  }
  return next;
}

export function removeCheck(mint: string, storage?: Storage): RecentCheck[] {
  const target = storageOrNull(storage);
  if (!target) return [];
  const next = readRecent(target).filter((row) => row.mint !== mint);
  try {
    target.setItem(KEY, JSON.stringify(next));
  } catch {
    return readRecent(target);
  }
  return next;
}

export function clearRecent(storage?: Storage): RecentCheck[] {
  const target = storageOrNull(storage);
  if (!target) return [];
  try {
    target.removeItem(KEY);
  } catch {
    return readRecent(target);
  }
  return [];
}

export function relativeTime(at: number, now = Date.now()): string {
  const delta = Math.max(0, now - at);
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;
  if (delta < minute) return "just now";
  if (delta < hour) return `${Math.floor(delta / minute)}m ago`;
  if (delta < day) return `${Math.floor(delta / hour)}h ago`;
  return `${Math.floor(delta / day)}d ago`;
}
