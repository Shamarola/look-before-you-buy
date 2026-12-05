import type { Currency, FxRates } from "./types";

export function num(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return null;
}

export function compactUsd(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1_000_000_000) {
    const n = abs / 1_000_000_000;
    return `${sign}$${trimNum(n)}B`;
  }
  if (abs >= 1_000_000) {
    const n = abs / 1_000_000;
    return `${sign}$${trimNum(n)}M`;
  }
  if (abs >= 1_000) {
    const n = abs / 1_000;
    return `${sign}$${trimNum(n)}k`;
  }
  if (abs >= 100) return `${sign}$${Math.round(abs)}`;
  if (abs >= 1) {
    const rounded = Math.round(abs * 100) / 100;
    return `${sign}$${Number.isInteger(rounded) ? rounded.toFixed(0) : trimNum(rounded)}`;
  }
  return `${sign}$${abs.toPrecision(2)}`;
}

function trimNum(n: number): string {
  const rounded = n >= 10 ? Math.round(n) : Math.round(n * 10) / 10;
  return String(rounded);
}

export function formatSupply(raw: string | null, decimals: number | null): string {
  if (!raw || decimals == null) return "—";
  try {
    const value = BigInt(raw.split(".")[0] || "0");
    const base = BigInt(10) ** BigInt(decimals);
    const whole = value / base;
    if (whole >= BigInt(1_000_000_000)) return `${trimNum(Number(whole) / 1_000_000_000)}B`;
    if (whole >= BigInt(1_000_000)) return `${trimNum(Number(whole) / 1_000_000)}M`;
    return whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  } catch {
    return "—";
  }
}

export function shortAddress(address: string): string {
  if (address.length <= 12) return address;
  return `${address.slice(0, 4)}…${address.slice(-4)}`;
}

export function formatPct(value: number | null, digits = 0): string {
  if (value == null || !Number.isFinite(value)) return "—";
  const abs = Math.abs(value);
  const d = digits > 0 ? digits : abs >= 10 || abs === 0 ? 0 : 1;
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(d)}%`;
}

export function ageFrom(iso: string | null, now: number): { ms: number; phrase: string; title: string } | null {
  if (!iso) return null;
  const then = Date.parse(iso);
  if (!Number.isFinite(then)) return null;
  const ms = Math.max(0, now - then);
  const minutes = Math.round(ms / 60_000);
  const hours = Math.round(ms / 3_600_000);
  const days = Math.round(ms / 86_400_000);
  if (minutes < 60) {
    const n = Math.max(1, minutes);
    const phrase = n === 1 ? "1 minute" : `${n} minutes`;
    return { ms, phrase, title: `Created ${phrase} ago` };
  }
  if (hours < 36) {
    const n = Math.max(1, hours);
    const phrase = n === 1 ? "1 hour" : `${n} hours`;
    return { ms, phrase, title: `Created ${phrase} ago` };
  }
  if (days < 14) {
    const n = Math.max(1, days);
    const phrase = n === 1 ? "1 day" : `${n} days`;
    return { ms, phrase, title: `Created ${phrase} ago` };
  }
  if (days < 60) {
    const weeks = Math.max(1, Math.round(days / 7));
    const phrase = weeks === 1 ? "1 week" : `${weeks} weeks`;
    return { ms, phrase, title: `Created ${phrase} ago` };
  }
  const date = new Date(then);
  const pretty = date.toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
  return { ms, phrase: pretty, title: `Trading since ${pretty}` };
}

const FX_FALLBACK: FxRates = { usd: 1, eur: 0.92, sek: 10.5 };

export function convertFromUsd(usd: number, currency: Currency, fx: FxRates): number {
  if (currency === "usd") return usd;
  const rate = currency === "eur" ? fx.eur : fx.sek;
  if (!rate || !Number.isFinite(rate)) return usd * (currency === "eur" ? FX_FALLBACK.eur : FX_FALLBACK.sek);
  const usdPeg = fx.usd || 1;
  return usd * (rate / usdPeg);
}

const SUBSCRIPT = ["₀", "₁", "₂", "₃", "₄", "₅", "₆", "₇", "₈", "₉"];

function subscript(value: number): string {
  return String(value).split("").map((digit) => SUBSCRIPT[Number(digit)] ?? digit).join("");
}

function moneyLocale(currency: Currency): string {
  if (currency === "sek") return "sv-SE";
  if (currency === "eur") return "de-DE";
  return "en-US";
}

/** Tiny prices such as 0.00000006 render as $0.0₇6 instead of $0.00. */
export function formatTinyPrice(value: number, currency: Currency): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  const probe = new Intl.NumberFormat(moneyLocale(currency), {
    style: "currency",
    currency: currency.toUpperCase(),
    maximumFractionDigits: 0,
  }).format(0);
  const symbol = probe.replace(/[\d\s.,]/g, "") || "$";
  const fixed = abs.toFixed(18);
  const match = /^0\.(0+)([1-9]\d*)/.exec(fixed);
  if (!match) return `${sign}${symbol}${abs.toPrecision(2)}`;
  const zeros = match[1].length;
  const digits = match[2].slice(0, 3);
  if (zeros < 4) {
    return new Intl.NumberFormat(moneyLocale(currency), {
      style: "currency",
      currency: currency.toUpperCase(),
      maximumSignificantDigits: 3,
    }).format(value);
  }
  const prefix = symbol.length > 1 ? `${symbol} ` : symbol;
  return `${sign}${prefix}0.0${subscript(zeros)}${digits}`;
}

export function formatMoney(usd: number | null, currency: Currency, fx: FxRates): string {
  if (usd == null || !Number.isFinite(usd)) return "—";
  const value = convertFromUsd(usd, currency, fx);
  const abs = Math.abs(value);
  if (abs > 0 && abs < 0.01) return formatTinyPrice(value, currency);
  if (abs >= 1_000_000) {
    return new Intl.NumberFormat(moneyLocale(currency), {
      style: "currency",
      currency: currency.toUpperCase(),
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(value);
  }
  return new Intl.NumberFormat(moneyLocale(currency), {
    style: "currency",
    currency: currency.toUpperCase(),
    maximumFractionDigits: abs >= 1000 ? 0 : abs >= 1 ? 2 : 4,
  }).format(value);
}

export function formatBalance(amount: number): string {
  if (!Number.isFinite(amount)) return "—";
  if (amount >= 1000) {
    return new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(amount);
  }
  if (amount >= 1) return amount.toLocaleString("en-US", { maximumFractionDigits: 4 });
  return amount.toLocaleString("en-US", { maximumSignificantDigits: 4 });
}
