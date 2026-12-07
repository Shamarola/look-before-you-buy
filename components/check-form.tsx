"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { parseMintInput } from "@/lib/parse-mint";

export function CheckForm({ autoFocus = false, compact = false }: { autoFocus?: boolean; compact?: boolean }) {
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
      className={compact ? "" : "mt-6"}
      onSubmit={(event) => {
        event.preventDefault();
        submit(value);
      }}
    >
      <label htmlFor="token" className="text-sm font-medium">
        {compact ? "Check another token" : "Token address or link"}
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
            className="h-14 w-full rounded-2xl border border-white/15 bg-white/10 px-4 pr-24 font-mono text-base text-ink shadow-sm outline-none backdrop-blur placeholder:font-sans placeholder:text-white/55"
          />
          <button
            type="button"
            onClick={paste}
            className="absolute top-1.5 right-1.5 inline-flex h-11 items-center rounded-xl px-3 text-sm font-medium text-ink hover:bg-white/10"
          >
            Paste
          </button>
        </div>
        <button
          type="submit"
          className="btn-glow inline-flex h-14 items-center justify-center gap-2 rounded-2xl px-6 text-base font-semibold"
        >
          Check token
          <span aria-hidden="true">→</span>
        </button>
      </div>
      {compact ? null : (
        <p className="mt-2 text-sm text-muted">
          Works with a token address, or a link from pump.fun, DexScreener, GeckoTerminal, Birdeye, or Jupiter.
        </p>
      )}
      {error ? (
        <p role="alert" className="mt-2 text-sm text-risk">
          {error}
        </p>
      ) : null}
      {pasteNote ? <p className="mt-2 text-sm text-care">{pasteNote}</p> : null}
    </form>
  );
}
