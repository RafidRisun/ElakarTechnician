/**
 * Wraps paged guest discovery in an infinite Query keyed by service and exact
 * selected coordinates, exposing a merged list and separate next-page retry behavior.
 */
import { useInfiniteQuery } from "@tanstack/react-query";
import type { Point } from "@/domain/location";
import type { ServiceCategory } from "@/domain/services";
import { errorCode } from "@/lib/http/api-error";
import { queryKeys } from "@/lib/query/keys";
import { searchProviders, uniqueProviders } from "./discovery-api";

export function useNearbyProviders(service: ServiceCategory, point: Point) {
  // A different category or exact pin gets a different cache entry. Thirty
  // seconds of freshness avoids immediate repeat reads for the same guest search.
  const query = useInfiniteQuery({
    queryKey: queryKeys.providers(service, point),
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) =>
      searchProviders(service, point, pageParam, signal),
    getNextPageParam: (page) => (page.hasMore ? page.page + 1 : undefined),
    staleTime: 30000,
  });
  return {
    results: query.data
      ? { items: uniqueProviders(query.data.pages), hasMore: query.hasNextPage }
      : null,
    loading: query.isPending || query.isFetchingNextPage,
    error: query.error ? errorCode(query.error) : null,
    loadMore: () => {
      if (!query.isFetching && query.hasNextPage) void query.fetchNextPage();
    },
    // A failed appended page retries that page; an initial/background failure
    // refetches the query rather than blindly advancing the page number.
    retry: () => {
      if (query.isFetchNextPageError) void query.fetchNextPage();
      else void query.refetch();
    },
  };
}
