"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-xl px-5 py-20">
      <h1 className="font-serif text-4xl font-semibold tracking-tight">Something broke on this page</h1>
      <p className="mt-3 text-muted">The check itself may still work if you try again.</p>
      <button type="button" onClick={reset} className="mt-6 min-h-11 rounded-full bg-ink px-5 font-semibold text-card">
        Try again
      </button>
    </main>
  );
}
