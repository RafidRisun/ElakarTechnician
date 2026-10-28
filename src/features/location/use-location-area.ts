/**
 * Coalesces pin changes before reverse lookup and exposes only the matching
 * localized area. Old coordinate/language results cannot enable provider confirmation.
 */
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import type { Point } from "@/domain/location";
import type { Language } from "@/i18n/translations";
import { resolveArea } from "./location-api";

export function useLocationArea(point: Point | null, language: Language) {
  const latitude = point?.latitude,
    longitude = point?.longitude;
  const request = useMemo(
    () =>
      latitude === undefined || longitude === undefined
        ? null
        : { latitude, longitude, language },
    [latitude, longitude, language],
  );
  // Wait 350 ms after the last pin/language change. Reference equality below
  // means a settled old request cannot supply an area for a newly moved pin.
  const [settled, setSettled] = useState<typeof request>(null);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(request), 350);
    return () => clearTimeout(timer);
  }, [request]);
  const current = !!request && settled === request;
  // Cache names for 24 hours by exact coordinates/language and forward Query
  // cancellation to HTTP. Focus/reconnect and automatic retries cannot trigger extra lookups.
  const query = useQuery({
    queryKey: [
      "public",
      "area",
      settled?.latitude,
      settled?.longitude,
      settled?.language,
    ],
    enabled: current,
    queryFn: ({ signal }) => resolveArea(settled!, settled!.language, signal),
    staleTime: 24 * 60 * 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  // Use only the returned name, bounded to the profile API's area limit. The
  // geocoder's nearby result coordinates never replace the provider's selected pin.
  const area = current
    ? (query.data?.[0]?.name ?? "").trim().slice(0, 160).trimEnd()
    : "";
  const loading =
    !!request && (!current || query.isPending || query.isFetching);
  return {
    area: loading ? "" : area,
    loading,
    failed: current && !loading && (!!query.error || area.length < 2),
    retry: () => {
      void query.refetch();
    },
  };
}
