export default function Loading() {
  return (
    <div
      className="fixed top-0 left-0 right-0 z-50 h-1 bg-primary-tint overflow-hidden"
      role="status"
      aria-label="Loading page"
    >
      <div className="h-full w-1/3 bg-primary animate-pulse rounded-full" />
    </div>
  );
}
