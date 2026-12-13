import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="panel max-w-xl p-6">
      <h1 className="text-xl font-semibold">Not found in this workspace</h1>
      <p className="mt-2 text-muted">
        The record does not exist here, or it has not been shared with you. If you expected to see it, check that you are
        in the right workspace.
      </p>
      <Link href="/" className="btn mt-4">
        Go to Home
      </Link>
    </div>
  );
}
