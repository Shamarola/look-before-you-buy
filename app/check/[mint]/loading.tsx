export default function CheckLoading() {
  return (
    <main className="mx-auto w-full max-w-3xl px-5 py-8" aria-busy="true">
      <div className="skeleton h-4 w-28" />
      <div className="mt-6 flex items-center gap-3">
        <div className="skeleton h-12 w-12 rounded-2xl" />
        <div className="skeleton h-8 w-48" />
      </div>
      <div className="mt-6 rounded-[28px] bg-card px-6 py-7">
        <div className="flex items-center gap-4">
          <div className="skeleton h-14 w-14 rounded-2xl" />
          <div className="skeleton h-12 w-40" />
        </div>
        <div className="skeleton mt-5 h-2.5 w-full max-w-sm" />
        <ol className="mt-5 flex flex-col gap-2 text-sm text-muted">
          <li>Reading the token on Solana…</li>
          <li>Checking price and pools…</li>
          <li>Writing the verdict…</li>
        </ol>
      </div>
      <div className="mt-8 grid gap-3 sm:grid-cols-2">
        <div className="skeleton h-28 w-full" />
        <div className="skeleton h-28 w-full" />
      </div>
    </main>
  );
}
