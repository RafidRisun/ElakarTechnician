/**
 * Track which authentication lifetime may still commit an asynchronous result.
 * A request captures the generation when it starts; login/logout/expiry advances it, making earlier completions stale even if they finish successfully.
 */
import type { QueryClient } from "@tanstack/react-query";

/** A captured generation is a capability to update only the originating session. */
export class SessionScope {
  generation = 0;
  advance() {
    // This counter is an in-memory lifetime marker, not a password or API token.
    return ++this.generation;
  }
  isCurrent(generation: number) {
    return this.generation === generation;
  }
}

export async function resetSessionQueries(
  client: QueryClient,
  realm: "provider" | "admin",
) {
  // Cancel before removing cached values, otherwise an older in-flight response
  // could complete after sign-out and bring back private data. The realm prefix
  // deliberately leaves public searches and the other login type alone.
  await client.cancelQueries({ queryKey: [realm] });
  client.removeQueries({ queryKey: [realm] });
}
