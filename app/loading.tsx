export default function Loading() {
  return (
    <main className="route-loading" role="status" aria-live="polite" aria-busy="true">
      <span className="route-loading-mark" aria-hidden="true">س</span>
      <span className="route-loading-spinner" aria-hidden="true" />
      <span className="route-loading-label">لحظات ونكمل</span>
    </main>
  );
}
