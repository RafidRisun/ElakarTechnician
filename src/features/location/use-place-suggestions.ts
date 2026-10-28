/**
 * Runs place suggestions from an explicit submitted query/language snapshot.
 * The picker owns text input; typing or changing UI language alone does not create a request.
 */
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { errorCode } from "@/lib/http/api-error";
import { PlaceSearchRequest, searchPlaces } from "./location-api";
export type { PlaceSearchRequest, PlaceSuggestion } from "./location-api";

export function usePlaceSuggestions(request: PlaceSearchRequest | null) {
  const active = !!request && request.query.trim().length >= 3;
  // The key uses the submitted language, not the live UI language. Disabling
  // automatic retry/focus/reconnect refetch keeps requests tied to explicit search intent.
  const query = useQuery({
    queryKey: [
      "public",
      "place-search",
      request?.query.trim(),
      request?.language,
    ],
    enabled: active,
    queryFn: ({ signal }) =>
      searchPlaces(request!.query, request!.language, signal),
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const previous = useRef(request);
  const { refetch } = query;
  useEffect(() => {
    const before = previous.current;
    previous.current = request;
    // Submitting the same query is an intentional retry, not a typing effect.
    if (
      active &&
      before &&
      before !== request &&
      before.query === request?.query &&
      before.language === request.language
    )
      void refetch();
  }, [request, active, refetch]);
  const current = active && !query.isFetching;
  return {
    places: current ? (query.data ?? []) : [],
    error: current && query.error ? errorCode(query.error) : null,
    loading: active && (query.isPending || query.isFetching),
    empty: current && !!query.data && !query.data.length,
  };
}
