import type { Coordinates, TourContent } from "../../domain/tour";
export type CoordinateInput = { lat: string; lng: string };
export type CoordinateInputs = Record<string, CoordinateInput>;
export function coordinateInputs(content: TourContent): CoordinateInputs {
  return Object.fromEntries(
    content.checkpoints.map((c) => [
      c.id,
      {
        lat: c.coordinates?.lat.toString() ?? "",
        lng: c.coordinates?.lng.toString() ?? "",
      },
    ]),
  );
}
export function coordinateError(input: CoordinateInput): string | null {
  const a = input.lat.trim(),
    b = input.lng.trim();
  if (!a && !b) return null;
  if (!a || !b) return "Enter both latitude and longitude, or clear both.";
  const lat = Number(a),
    lng = Number(b);
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  )
    return "Latitude must be from -90 to 90 and longitude from -180 to 180.";
  return null;
}
export function parsedCoordinates(input: CoordinateInput): Coordinates | null {
  return input.lat.trim() && input.lng.trim() && !coordinateError(input)
    ? { lat: Number(input.lat), lng: Number(input.lng) }
    : null;
}
