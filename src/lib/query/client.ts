/**
 * Create the application Query cache and common request policies.
 * Features can choose freshness for their data; the defaults permit one transient read retry and prevent automatic write replay.
 */
import { QueryClient } from "@tanstack/react-query";
import { ApiError, isCancelled } from "@/lib/http/api-error";

export function retryRead(failureCount: number, error: unknown): boolean {
  // Retrying authentication, validation or conflict responses cannot fix them.
  // Only a network interruption or server failure gets one extra read attempt.
  if (failureCount >= 1 || isCancelled(error)) return false;
  return (
    error instanceof ApiError &&
    (error.code === "network_error" || error.status >= 500)
  );
}

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Zero staleTime means an existing value may render immediately but is
        // eligible for refresh. Discovery overrides this with its own short window.
        staleTime: 0,
        gcTime: 5 * 60 * 1000,
        retry: retryRead,
        refetchOnWindowFocus: true,
      },
      // Attempt writes now instead of silently queueing them for a later account
      // or connection. Workflow locks and explicit recovery handle uncertain saves.
      mutations: { retry: false, networkMode: "always" },
    },
  });
}
