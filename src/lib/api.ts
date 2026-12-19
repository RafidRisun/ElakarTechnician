/**
 * Provider/public HTTP entry point used by feature API functions.
 * It adds platform-specific session transport, delegates JSON mechanics, and turns an eligible 401 into a provider-session expiry notification.
 */
import { Platform } from "react-native";
import { validateApiUrl } from "./http/configuration";
import { ApiError } from "./http/api-error";
import { requestJson, RequestOptions } from "./http/request";
import {
  currentToken,
  expireSession,
  tokenVersion,
} from "./http/session-token";

// The Docker web export uses its own origin. Native builds need a reachable
// EXPO_PUBLIC_API_URL. The Android fallback targets the emulator's host PC.
export const API_URL = (
  process.env.EXPO_PUBLIC_API_URL ||
  (Platform.OS === "web" &&
    process.env.EXPO_PUBLIC_SAME_ORIGIN === "1" &&
    typeof window !== "undefined" &&
    window.location.origin) ||
  (Platform.OS === "android" ? "http://10.0.2.2:5080" : "http://localhost:5080")
).replace(/\/$/, "");
validateApiUrl(API_URL);

export async function api<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  // Capture this before awaiting fetch: a delayed 401 must not sign out a user
  // who has since established a different session.
  const requestVersion = tokenVersion();
  const token = currentToken();
  try {
    return await requestJson<T>(API_URL + "/api" + path, {
      ...options,
      credentials: Platform.OS === "web" ? "include" : "omit",
      headers: {
        "X-Elakar-Client": Platform.OS === "web" ? "web" : "native",
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
    });
  } catch (error) {
    // Session restoration owns its guest response; other calls may expire only
    // the authentication generation that originated the request.
    if (
      path !== "/me" &&
      error instanceof ApiError &&
      error.status === 401 &&
      error.code === "session_expired"
    )
      expireSession(requestVersion);
    throw error;
  }
}

export function photoUri(path: string | null) {
  // Profile responses store relative static-file paths, not device-local URIs.
  return path ? API_URL + path : undefined;
}
