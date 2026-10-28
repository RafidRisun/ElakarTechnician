/**
 * Hydration guard for routes that depend on browser-only state such as query parameters.
 * The server snapshot is false and the browser snapshot is true, so static HTML does not make premature navigation decisions.
 */
import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

// Static web HTML has no query parameters. Resolve query-based screens after hydration.
export function useClientReady() {
  return useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
}
