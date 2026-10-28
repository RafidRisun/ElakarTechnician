/**
 * Shared transport error representation. The backend code drives translated UI feedback, while the HTTP status drives retry/auth decisions; cancellation is kept separate.
 */
export class ApiError extends Error {
  constructor(
    public code: string,
    public status = 0,
  ) {
    super(code);
  }
}

export function errorCode(error: unknown): string {
  // Screens render a translated code, not raw exception details or server messages.
  return error instanceof ApiError ? error.code : "network_error";
}

export function isCancelled(error: unknown): boolean {
  // Both fetch and the transport use AbortError for a deliberately abandoned read.
  return error instanceof Error && error.name === "AbortError";
}
