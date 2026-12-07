import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-5 py-20">
      <h1 className="font-serif text-4xl font-semibold tracking-tight">That page isn&apos;t here</h1>
      <p className="mt-3 text-muted">The check you want is on the home page.</p>
      <Link href="/" className="mt-6 inline-flex min-h-11 items-center font-medium underline">
        Back home
      </Link>
    </main>
  );
}
