import Link from 'next/link';

export default function RootNotFound() {
  return (
    <main className="mx-auto max-w-xl px-6 py-16">
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="mt-2 text-muted">There is nothing at this address.</p>
      <Link href="/" className="btn mt-4">
        Go to Home
      </Link>
    </main>
  );
}
