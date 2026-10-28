/**
 * Map lookup transport: Photon suggestions, Nominatim text geocoding and reverse
 * area lookup are distinct API calls returning named coordinates through the backend.
 */
import type { Point } from "@/domain/location";
import type { Language } from "@/i18n/translations";
import { api } from "@/lib/api";

export type PlaceSuggestion = Point & { name: string };
export type PlaceSearchRequest = { query: string; language: Language };
// Full-screen submitted search uses the Photon proxy; the embedded form
// keeps its separate Nominatim text-geocoding endpoint.
export const searchPlaces = (
  query: string,
  language: Language,
  signal?: AbortSignal,
) =>
  api<PlaceSuggestion[]>(
    `/places/suggest?q=${encodeURIComponent(query.trim())}&language=${language}`,
    { signal },
  );
export const geocodePlaces = (
  query: string,
  language: Language,
  signal?: AbortSignal,
) =>
  api<PlaceSuggestion[]>(
    `/geocode?q=${encodeURIComponent(query.trim())}&language=${language}`,
    { signal },
  );
export const resolveArea = (
  point: Point,
  language: Language,
  signal?: AbortSignal,
) =>
  api<PlaceSuggestion[]>(
    `/geocode?latitude=${point.latitude}&longitude=${point.longitude}&language=${language}`,
    { signal },
  );
