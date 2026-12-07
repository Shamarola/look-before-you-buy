"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-xl px-5 py-20">
      <h1 className="font-serif text-4xl font-semibold tracking-tight text-balance">Something broke on this page</h1>
      <p className="mt-3 text-base leading-relaxed text-muted">The check itself may still work if you try again.</p>
      <button type="button" onClick={reset} className="btn-glow mt-6 inline-flex min-h-12 items-center rounded-full px-5 font-semibold">
        Try again
      </button>
    </main>
  );
}
