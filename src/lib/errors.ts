export class TourError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
export function tourError(error: unknown): TourError {
  const raw =
    error && typeof error === "object" && "message" in error
      ? String(error.message)
      : "";
  if (raw.includes("context_conflict"))
    return new TourError(
      "conflict",
      "These private source notes changed in another tab. Your edits are still here. Copy them before reloading.",
    );
  if (raw.includes("revision_conflict"))
    return new TourError(
      "conflict",
      "This draft changed in another tab. Your edits are still here. Copy them before reloading the saved draft.",
    );
  if (raw.includes("not_found"))
    return new TourError(
      "not_found",
      "This tour is unavailable or belongs to another author.",
    );
  if (raw.includes("invalid_content") || raw.includes("duplicate_checkpoint"))
    return new TourError(
      "invalid_content",
      "Check the tour fields and try again.",
    );
  if (raw.includes("photos_not_ready"))
    return new TourError(
      "photos_not_ready",
      "Photo uploads are not connected yet.",
    );
  if (raw.includes("JWT") || raw.includes("sign_in_required"))
    return new TourError(
      "sign_in_required",
      "Your sign-in expired. Your edits are still here. Sign in again to save.",
    );
  return new TourError(
    "service",
    "The service could not complete this request. The result could not be confirmed. Keep your edits and try again.",
  );
}
