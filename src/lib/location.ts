import { Point } from "./api";

export function pointFromParams(
  latitude?: string,
  longitude?: string,
): Point | null {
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
