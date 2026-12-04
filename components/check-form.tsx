"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { parseMintInput } from "@/lib/parse-mint";

export function CheckForm({ autoFocus = false }: { autoFocus?: boolean }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pasteNote, setPasteNote] = useState<string | null>(null);

  function submit(text: string) {
    const parsed = parseMintInput(text);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setError(null);
    const query = parsed.kind === "pool" ? "?lookup=pool" : parsed.kind === "ambiguous" ? "?lookup=auto" : "";
    router.push(`/check/${parsed.address}${query}`);
  }

  async function paste() {
    try {
      const text = await navigator.clipboard.readText();
      setValue(text.trim());
      setPasteNote(null);
      setError(null);
      inputRef.current?.focus();
    } catch {
      setPasteNote("Clipboard is blocked. Paste with your keyboard instead.");
    }
  }

  return (
    <form
      id="check"
      className="mt-6"
      onSubmit={(event) => {
        event.preventDefault();
        submit(value);
      }}
    >
      <label htmlFor="token" className="text-sm font-medium">
        Token address or link
      </label>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        <div className="relative min-w-0 flex-1">
          <input
            ref={inputRef}
            id="token"
            name="token"
            value={value}
            autoFocus={autoFocus}
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder="Paste a Solana address or a link"
            onChange={(event) => {
              setValue(event.target.value);
              if (error) setError(null);
            }}
            className="h-14 w-full rounded-2xl border border-line bg-card px-4 pr-24 text-base text-ink shadow-sm outline-none placeholder:text-muted/70"
          />
          <button
            type="button"
            onClick={paste}
            className="absolute top-2 right-2 h-10 rounded-xl px-3 text-sm font-medium text-ink hover:bg-paper"
          >
            Paste
          </button>
        </div>
        <button
          type="submit"
          className="h-14 rounded-2xl bg-ink px-6 text-base font-semibold text-card hover:bg-ink/90"
        >
          Check token
        </button>
      </div>
      <p className="mt-2 text-sm text-muted">
        Works with a token address, or a link from pump.fun, DexScreener, GeckoTerminal, Birdeye, or Jupiter.
      </p>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-risk">
          {error}
        </p>
      ) : null}
      {pasteNote ? <p className="mt-2 text-sm text-care">{pasteNote}</p> : null}
    </form>
  );
}
