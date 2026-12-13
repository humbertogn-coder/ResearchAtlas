export default function Loading() {
  return (
    <div role="status" aria-live="polite" className="max-w-3xl space-y-4">
      <span className="sr-only">Loading…</span>
      <div className="h-8 w-64 rounded bg-sunken" />
      <div className="h-4 w-96 max-w-full rounded bg-sunken" />
      <div className="h-40 rounded-lg border border-line bg-surface" />
    </div>
  );
}
