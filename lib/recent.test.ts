import { describe, expect, it } from "vitest";
import { clearRecent, readRecent, RECENT_LIMIT, relativeTime, rememberCheck, removeCheck, type RecentCheck } from "./recent";

function memory(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key) => (map.has(key) ? map.get(key)! : null),
    key: (index) => [...map.keys()][index] ?? null,
    removeItem: (key) => {
      map.delete(key);
    },
    setItem: (key, value) => {
      map.set(key, value);
    },
  };
}

function row(partial: Partial<RecentCheck> & { mint: string }): RecentCheck {
  return {
    name: "Jupiter",
    symbol: "JUP",
    imageUrl: "https://example.test/jup.png",
    verdict: "green",
    score: 12,
    at: 1_000,
    ...partial,
  };
}

describe("recent checks", () => {
  it("returns nothing when there is no browser storage", () => {
    expect(readRecent()).toEqual([]);
    expect(rememberCheck(row({ mint: "mint-a" }))).toEqual([]);
  });

  it("stores newest first, dedupes by mint, and caps the list", () => {
    const storage = memory();
    rememberCheck(row({ mint: "mint-a", at: 1, score: 10 }), storage);
    rememberCheck(row({ mint: "mint-b", symbol: "BONK", verdict: "yellow", score: 40, at: 2 }), storage);
    const updated = rememberCheck(row({ mint: "mint-a", verdict: "red", score: 80, at: 3, name: "Jupiter again" }), storage);
    expect(updated.map((item) => item.mint)).toEqual(["mint-a", "mint-b"]);
    expect(updated[0]).toMatchObject({ verdict: "red", score: 80, name: "Jupiter again", at: 3 });

    for (let index = 0; index < 30; index += 1) {
      rememberCheck(row({ mint: `mint-${index}`, at: 100 + index }), storage);
    }
    const all = readRecent(storage);
    expect(all).toHaveLength(RECENT_LIMIT);
    expect(all[0]?.mint).toBe("mint-29");
    expect(all.some((item) => item.mint === "mint-0")).toBe(false);
  });

  it("drops a broken list and rows that have no display score", () => {
    const storage = memory();
    storage.setItem("sts-recent", "not-json");
    expect(readRecent(storage)).toEqual([]);
    storage.setItem(
      "sts-recent",
      JSON.stringify([{ mint: "old", symbol: "OLD", verdict: "green", at: 1 }, row({ mint: "new", score: 140 })]),
    );
    expect(readRecent(storage).map((item) => [item.mint, item.score])).toEqual([["new", 100]]);
  });

  it("removes one row and clears the rest", () => {
    const storage = memory();
    rememberCheck(row({ mint: "mint-a" }), storage);
    rememberCheck(row({ mint: "mint-b" }), storage);
    expect(removeCheck("mint-a", storage).map((item) => item.mint)).toEqual(["mint-b"]);
    expect(clearRecent(storage)).toEqual([]);
    expect(readRecent(storage)).toEqual([]);
  });

  it("formats a relative time", () => {
    const now = 10 * 24 * 60 * 60 * 1000;
    expect(relativeTime(now - 10_000, now)).toBe("just now");
    expect(relativeTime(now - 5 * 60_000, now)).toBe("5m ago");
    expect(relativeTime(now - 3 * 60 * 60_000, now)).toBe("3h ago");
    expect(relativeTime(now - 2 * 24 * 60 * 60_000, now)).toBe("2d ago");
  });
});
