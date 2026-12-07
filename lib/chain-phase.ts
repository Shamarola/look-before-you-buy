/** How long the chain read can sit before we say it is slow, then before we stop looking stuck. */
export const CHAIN_SLOW_MS = 8_000;
export const CHAIN_GIVE_UP_MS = 20_000;

export type ChainPhase = "loading" | "slow" | "timedOut" | "ready" | "error";

/**
 * A late success always wins, including after the give-up copy is on screen.
 * A give-up timer must not overwrite a result that already landed.
 */
export function nextChainPhase(phase: ChainPhase, event: "slow" | "giveUp" | "ready" | "error"): ChainPhase {
  if (event === "ready") return "ready";
  if (event === "error") return phase === "ready" ? phase : "error";
  if (phase === "ready" || phase === "error") return phase;
  if (event === "slow") return phase === "loading" ? "slow" : phase;
  return phase === "loading" || phase === "slow" ? "timedOut" : phase;
}

export function chainPendingCopy(phase: ChainPhase): { title: string; why: string } | null {
  if (phase === "loading") {
    return {
      title: "Reading the token on Solana",
      why: "Supply, mint, and freeze come from the blockchain. The holder chart is a CoinGecko preview until that arrives.",
    };
  }
  if (phase === "slow") {
    return {
      title: "Solana is taking longer than usual",
      why: "The chain read is still going. Holder bars stay on the CoinGecko preview and switch over if Solana answers.",
    };
  }
  if (phase === "timedOut") {
    return {
      title: "Solana didn't finish in time",
      why: "We stopped waiting so this page doesn't sit on a spinner. Holder bars are from CoinGecko, and a late chain read will still replace them.",
    };
  }
  if (phase === "error") {
    return {
      title: "Solana didn't answer",
      why: "The chain read failed. Holder bars are from CoinGecko. You can try the chain read again.",
    };
  }
  return null;
}

export function applyChainPendingCopy<T extends { id: string; title: string; why: string }>(reasons: T[], phase: ChainPhase): T[] {
  const copy = chainPendingCopy(phase);
  if (!copy) return reasons;
  return reasons.map((reason) => (reason.id === "chain-pending" ? { ...reason, title: copy.title, why: copy.why } : reason));
}

export function holderSourceLabel(source: "chain" | "coingecko" | null, phase: ChainPhase): string {
  if (source === "chain") return "on-chain";
  if (phase === "loading") return "CoinGecko preview. This switches to on-chain holders when Solana answers.";
  if (phase === "slow") return "CoinGecko preview. Solana is slow, and this chart still switches if the chain read finishes.";
  if (phase === "timedOut") return "via CoinGecko. Solana didn't finish in time. A late chain read will still replace this.";
  if (phase === "error") return "via CoinGecko. The chain read failed.";
  return "via CoinGecko";
}

export function supplyPendingValue(phase: ChainPhase): { value: string; hint: string } | null {
  if (phase === "loading") {
    return { value: "Reading…", hint: "Reading the supply on Solana." };
  }
  if (phase === "slow") {
    return { value: "Still reading…", hint: "The chain read is still going. This number fills in when Solana answers." };
  }
  if (phase === "timedOut") {
    return { value: "Didn't load", hint: "The chain read timed out. Try again for the on-chain supply." };
  }
  if (phase === "error") {
    return { value: "Didn't load", hint: "Solana didn't answer. Try again for the on-chain supply." };
  }
  return null;
}
