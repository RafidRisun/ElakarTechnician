/**
 * In-memory/native-storage access for the provider token, plus expiry notifications.
 * Web authentication uses an HttpOnly cookie instead; the version counter prevents work from an older login from replacing or expiring a newer one.
 */
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

let token: string | null = null;
let version = 0;
const expiredListeners = new Set<() => void>();

export const currentToken = () => token;
export const tokenVersion = () => version;
export async function loadToken() {
  if (Platform.OS !== "web") {
    // SecureStore is asynchronous. A sign-in can finish while this read is pending;
    // in that case its newer in-memory token must win over the older stored value.
    const captured = version;
    const stored = await SecureStore.getItemAsync("elakar-session");
    if (captured === version) token = stored;
  }
}
export async function saveToken(value: string | null) {
  // Native callers persist the token; web callers rely on the browser's cookie.
  // Advancing the version invalidates expiry notifications from earlier requests.
  if (Platform.OS !== "web") {
    if (value) await SecureStore.setItemAsync("elakar-session", value);
    else await SecureStore.deleteItemAsync("elakar-session");
  }
  token = value;
  version++;
}
export function onSessionExpired(listener: () => void) {
  // The transport reports expiry; the provider-session workflow decides how to
  // clear account-scoped queries and update the visible authentication state.
  expiredListeners.add(listener);
  return () => {
    expiredListeners.delete(listener);
  };
}
export function expireSession(requestVersion: number) {
  if (requestVersion === version)
    expiredListeners.forEach((listener) => listener());
}
