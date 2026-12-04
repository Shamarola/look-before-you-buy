"use client";

import { createContext, useContext, useEffect, useState } from "react";
import type { Currency } from "@/lib/types";

type CurrencyContextValue = {
  currency: Currency;
  setCurrency: (currency: Currency) => void;
};

const CurrencyContext = createContext<CurrencyContextValue>({
  currency: "usd",
  setCurrency: () => undefined,
});

const OPTIONS: { id: Currency; label: string }[] = [
  { id: "usd", label: "USD" },
  { id: "eur", label: "EUR" },
  { id: "sek", label: "SEK" },
];

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const [currency, setCurrencyState] = useState<Currency>("usd");

  useEffect(() => {
    const saved = window.localStorage.getItem("sts-currency");
    if (saved === "usd" || saved === "eur" || saved === "sek") setCurrencyState(saved);
  }, []);

  const setCurrency = (next: Currency) => {
    setCurrencyState(next);
    window.localStorage.setItem("sts-currency", next);
  };

  return <CurrencyContext.Provider value={{ currency, setCurrency }}>{children}</CurrencyContext.Provider>;
}

export function useCurrency() {
  return useContext(CurrencyContext);
}

export function CurrencySwitch() {
  const { currency, setCurrency } = useCurrency();
  return (
    <div role="radiogroup" aria-label="Currency" className="flex rounded-full border border-line bg-card p-1">
      {OPTIONS.map((option) => {
        const selected = currency === option.id;
        return (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => setCurrency(option.id)}
            className={`inline-flex min-h-11 items-center rounded-full px-3 text-sm font-medium ${selected ? "bg-ink text-card" : "text-ink"}`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
