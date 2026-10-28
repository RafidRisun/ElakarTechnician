/**
 * Connect native focus/network events to Query through small injectable adapters.
 * The returned cleanup removes both subscriptions; tests can exercise this lifecycle without loading a native app.
 */
type Lifecycle = {
  subscribeAppState: (listener: (state: string) => void) => () => void;
  subscribeNetwork: (
    listener: (state: { isConnected: boolean | null }) => void,
  ) => () => void;
  setFocused: (focused: boolean | undefined) => void;
  setOnline: (online: boolean) => void;
};

export function connectNativeQueryLifecycle(lifecycle: Lifecycle) {
  // App focus controls background revalidation; it does not select a screen or
  // automatically submit any place-search text.
  const removeFocus = lifecycle.subscribeAppState((state) =>
    lifecycle.setFocused(state === "active"),
  );
  const removeNetwork = lifecycle.subscribeNetwork((state) => {
    // Unknown Internet reachability must not disable a local LAN API.
    if (state.isConnected !== null) lifecycle.setOnline(state.isConnected);
  });
  return () => {
    // A remount/hot reload must not leave duplicate native event subscriptions.
    removeFocus();
    removeNetwork();
    lifecycle.setFocused(undefined);
  };
}
