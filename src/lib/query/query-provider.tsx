/**
 * Root React Query setup. The same client survives component rerenders, while each application/render instance gets its own cache instead of a process-global private-data cache.
 */
import NetInfo from "@react-native-community/netinfo";
import {
  focusManager,
  onlineManager,
  QueryClientProvider,
} from "@tanstack/react-query";
import { PropsWithChildren, useEffect, useState } from "react";
import { AppState, Platform } from "react-native";
import { createQueryClient } from "./client";
import { connectNativeQueryLifecycle } from "./native-lifecycle";

export function QueryProvider({ children }: PropsWithChildren) {
  // Passing the factory to useState constructs the cache once for this mounted
  // provider, rather than creating a new cache on every render.
  const [client] = useState(createQueryClient);
  useEffect(() => {
    // Query already understands browser visibility/network events. Native needs
    // these platform subscriptions, which are removed when this provider unmounts.
    if (Platform.OS === "web") return;
    return connectNativeQueryLifecycle({
      subscribeAppState: (listener) => {
        const subscription = AppState.addEventListener("change", listener);
        return () => subscription.remove();
      },
      subscribeNetwork: (listener) => NetInfo.addEventListener(listener),
      setFocused: (focused) => focusManager.setFocused(focused),
      setOnline: (online) => onlineManager.setOnline(online),
    });
  }, []);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
