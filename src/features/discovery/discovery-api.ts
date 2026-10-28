/**
 * Guest provider-search requests and page merging. The API owns the fixed-radius
 * filter/ranking; the client keeps the first occurrence when provider IDs overlap pages.
 */
import type { Point } from "@/domain/location";
import type { ServiceCategory } from "@/domain/services";
import { api } from "@/lib/api";
import type { ProviderResults } from "./provider-model";

export function searchProviders(
  service: ServiceCategory,
  point: Point,
  page: number,
  signal?: AbortSignal,
) {
  const params = new URLSearchParams({
    service,
    latitude: String(point.latitude),
    longitude: String(point.longitude),
    page: String(page),
  });
  return api<ProviderResults>("/providers?" + params, { signal });
}

// A provider may move between ranked pages while the customer paginates.
// Deduplicate by ID while preserving the server ordering of first-seen results.
export function uniqueProviders(pages: ProviderResults[]) {
  const seen = new Set<string>();
  return pages
    .flatMap((page) => page.items)
    .filter((provider) => {
      if (seen.has(provider.id)) return false;
      seen.add(provider.id);
      return true;
    });
}
