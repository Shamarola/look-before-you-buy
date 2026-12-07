const SENSITIVE = /https?:\/\/|api[-_]?key|helius|x-cg-|authorization|bearer\s|stack|\bat\s+\S+:\d+/i;

/** Client-facing copy. Drops anything that could carry an upstream URL, key, or stack. */
export function scrubMessage(message: string | null | undefined, fallback: string): string {
  if (!message || !message.trim() || SENSITIVE.test(message)) return fallback;
  return message.trim();
}
