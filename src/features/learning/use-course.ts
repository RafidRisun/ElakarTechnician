/**
 * Focused course reader scoped to provider account and authentication generation.
 * It revalidates stale progress while retaining readable content through transient failures.
 */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useIsFocused } from "expo-router";
import { useProviderSession } from "@/features/auth/provider-session";
import { errorCode } from "@/lib/http/api-error";
import { getCourse } from "./learning-api";
import { learningKeys } from "./learning-cache";

export function useCourse(badge: string | undefined) {
  const { profile, generation, isCurrentSession } = useProviderSession();
  const focused = useIsFocused();
  const valid = badge === "fundamental" || badge === "safety";
  const client = useQueryClient();
  const queryKey = learningKeys({
    generation,
    providerId: profile?.id ?? "",
  }).course(badge ?? "");
  const query = useQuery({
    queryKey,
    enabled: !!profile && valid && focused,
    queryFn: ({ signal }) =>
      getCourse(badge as "fundamental" | "safety", signal),
    // Progress is immediately stale so returning to a focused course revalidates
    // server prerequisites; cached successful content stays readable during that read.
    staleTime: 0,
  });
  const error = valid
    ? query.error
      ? errorCode(query.error)
      : null
    : "not_found";
  const unavailable = error === "content_not_ready" || error === "not_found";
  // Focus changes enabled, so mount and focus share Query's deduplicated read.
  // Successful content stays visible while that stale snapshot revalidates.
  return {
    course: unavailable ? null : (query.data ?? null),
    loading: !!profile && valid && query.isPending,
    // A failed or passed quiz invalidates the next step. Keep the checklist visible
    // while the focused hub fetches the authoritative group and lesson boundary.
    progressUnconfirmed:
      query.isFetching ||
      client.getQueryState(queryKey)?.isInvalidated === true,
    error,
    reload: () => {
      if (profile && valid && isCurrentSession()) void query.refetch();
    },
  };
}
