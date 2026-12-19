/**
 * Feature-independent JSON request mechanics: headers/body encoding, bounded waiting, response decoding and cancellation.
 * Provider/admin callers choose credentials and can supply their own API-error type without duplicating fetch handling.
 */
import { ApiError } from "./api-error";

export type RequestOptions = {
  method?: string;
  body?: unknown;
  signal?: AbortSignal;
  timeoutMs?: number;
};
type TransportOptions = RequestOptions & {
  headers: Record<string, string>;
  credentials: RequestCredentials;
  createError?: (
    code: string,
    status: number,
    payload: Record<string, unknown>,
  ) => ApiError;
};

/** JSON mechanics only. Authentication and feature-specific errors stay with callers. */
export async function requestJson<T>(
  url: string,
  options: TransportOptions,
): Promise<T> {
  // A local controller combines our timeout with Query/the screen's cancellation.
  // Aborting fetch stops waiting; it does not undo a write the server committed.
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    options.timeoutMs ?? 25000,
  );
  const abort = () => controller.abort();
  options.signal?.addEventListener("abort", abort);
  if (options.signal?.aborted) controller.abort();
  try {
    const form =
      typeof FormData !== "undefined" && options.body instanceof FormData
        ? options.body
        : null;
    const blob =
      typeof Blob !== "undefined" && options.body instanceof Blob
        ? options.body
        : null;
    const response = await fetch(url, {
      method: options.method ?? "GET",
      credentials: options.credentials,
      headers:
        form || blob
          ? options.headers
          : { "Content-Type": "application/json", ...options.headers },
      body:
        options.body === undefined
          ? undefined
          : (form ?? blob ?? JSON.stringify(options.body)),
      signal: controller.signal,
    });
    if (!response.ok) {
      // Error bodies can be missing/malformed. Preserve the HTTP status even then,
      // and allow the admin transport to retain its field-validation issues.
      const decoded = await response.json().catch(() => null);
      const payload = decoded && typeof decoded === "object" ? decoded : {};
      const code =
        typeof payload.code === "string"
          ? payload.code
          : response.status === 429
            ? "rate_limited"
            : "service_unavailable";
      throw (
        options.createError?.(code, response.status, payload) ??
        new ApiError(code, response.status)
      );
    }
    // Logout returns no JSON body; trying to decode its 204 would create a false error.
    return response.status === 204 ? (undefined as T) : await response.json();
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (options.signal?.aborted) {
      // Intentional navigation/query cancellation should not become a visible
      // network failure or trigger the transient-error retry policy.
      const cancelled = new Error("Request cancelled");
      cancelled.name = "AbortError";
      throw cancelled;
    }
    throw new ApiError("network_error");
  } finally {
    // Remove resources on success, failure and cancellation alike.
    clearTimeout(timeout);
    options.signal?.removeEventListener("abort", abort);
  }
}
