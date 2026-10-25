import { useEffect, useState } from "react";

import { errorCode } from "@/components/feedback";
import { Language } from "@/i18n/translations";
import { api, Point } from "@/lib/api";

export type PlaceSuggestion = Point & { name: string };
export type PlaceSearchRequest = { query: string; language: Language };
const MIN_QUERY_LENGTH = 3;

export function usePlaceSuggestions(request: PlaceSearchRequest | null) {
  const active = !!request && request.query.trim().length >= MIN_QUERY_LENGTH;
  const [result, setResult] = useState<{
    request: PlaceSearchRequest;
    places: PlaceSuggestion[];
    error: string | null;
  } | null>(null);

  useEffect(() => {
    if (!active || !request) return;
    const controller = new AbortController();
    void api<PlaceSuggestion[]>(
      "/places/suggest?q=" +
        encodeURIComponent(request.query.trim()) +
        "&language=" +
        request.language,
      { signal: controller.signal },
    )
      .then((places) => {
        if (!controller.signal.aborted)
          setResult({ request, places, error: null });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setResult({ request, places: [], error: errorCode(error) });
      });
    return () => controller.abort();
  }, [active, request]);

  // Results from a previous query are never selectable while the next search is pending.
  const current = active && result?.request === request ? result : null;
  return {
    places: current?.places ?? [],
    error: current?.error ?? null,
    loading: active && !current,
    empty: !!current && !current.error && current.places.length === 0,
  };
}
