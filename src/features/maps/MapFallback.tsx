export function MapFallback({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="map-fallback" role="status">
      <p>
        Map unavailable. Use the checkpoint photos and descriptions to find your
        way. Every checkpoint remains accessible.
      </p>
      <button onClick={onRetry}>Retry map</button>
    </div>
  );
}
