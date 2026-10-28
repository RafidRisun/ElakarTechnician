/**
 * Parse optional URL coordinates into a usable Point. Invalid or missing values remain null so a route can ask the user to select a location instead of searching a fabricated point.
 */
import { Point } from "@/domain/location";

export function pointFromParams(
  latitude?: string,
  longitude?: string,
): Point | null {
  // Missing query values must not become Number("") === 0 and accidentally search
  // at the equator/prime meridian. Zero itself remains a valid chosen coordinate.
  if (
    typeof latitude !== "string" ||
    typeof longitude !== "string" ||
    !latitude.trim() ||
    !longitude.trim()
  )
    return null;
  const point = { latitude: Number(latitude), longitude: Number(longitude) };
  return Number.isFinite(point.latitude) &&
    Number.isFinite(point.longitude) &&
    Math.abs(point.latitude) <= 90 &&
    Math.abs(point.longitude) <= 180
    ? point
    : null;
}
