export default function CheckLoading() {
  return (
    <main className="mx-auto w-full max-w-3xl px-5 py-8" aria-busy="true">
      <div className="skeleton h-4 w-28" />
      <div className="skeleton mt-6 h-10 w-56" />
      <div className="skeleton mt-6 h-44 w-full rounded-[28px]" />
      <p className="mt-4 text-muted">Starting the check…</p>
    </main>
  );
}
