/**
 * Connects provider authentication to React Query. The context exposes the cached
 * owned profile and session actions; a generation number separates successive logins.
 */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type { BadgeType } from "@/domain/services";
import type { ProviderProfile } from "@/features/profile/profile-model";
import { ApiError, errorCode } from "@/lib/http/api-error";
import {
  loadToken,
  onSessionExpired,
  saveToken,
} from "@/lib/http/session-token";
import { queryKeys } from "@/lib/query/keys";
import { resetSessionQueries, SessionScope } from "@/lib/query/session-scope";
import {
  AuthenticationResult,
  getCurrentProvider,
  registerProvider,
  Registration,
  signInProvider,
  signOutProvider,
} from "./auth-api";

type ProviderSession = {
  profile: ProviderProfile | null;
  generation: number;
  isCurrentSession: () => boolean;
  loading: boolean;
  authError: string | null;
  badges: Record<BadgeType, boolean>;
  refresh: () => Promise<void>;
  setProfile: (profile: ProviderProfile) => Promise<void>;
  register: (details: Registration) => Promise<void>;
  signIn: (phone: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};
const Context = createContext<ProviderSession | null>(null);

export function ProviderSessionProvider({ children }: PropsWithChildren) {
  const client = useQueryClient();
  const [scope] = useState(() => new SessionScope());
  const [generation, setGeneration] = useState(0);
  const transition = useRef(false);
  const authenticationLock = useRef(false);
  const key = queryKeys.providerSession(generation);

  // Advance authority before awaiting cache/storage cleanup. Any workflow holding
  // the previous generation must stop applying results, even if its HTTP call finishes.
  const expire = useCallback(async () => {
    if (transition.current) return;
    transition.current = true;
    const next = scope.advance();
    try {
      await resetSessionQueries(client, "provider");
      await saveToken(null);
      client.setQueryData(queryKeys.providerSession(next), null);
      setGeneration(next);
    } finally {
      transition.current = false;
    }
  }, [client, scope]);

  useEffect(
    () =>
      onSessionExpired(() => {
        void expire();
      }),
    [expire],
  );

  const session = useQuery({
    queryKey: key,
    queryFn: async ({ signal }): Promise<ProviderProfile | null> => {
      try {
        // Restoration is part of the query: storage failures become retryable
        // account errors, and protected requests wait for the native token.
        await loadToken();
        if (signal.aborted) {
          const cancelled = new Error("Session read cancelled");
          cancelled.name = "AbortError";
          throw cancelled;
        }
        return await getCurrentProvider(signal);
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          if (scope.isCurrent(generation) && client.getQueryData(key))
            await expire();
          return null;
        }
        throw error;
      }
    },
  });

  // The ref lock closes the gap before React can render a disabled button. A
  // successful login/register replaces provider caches and seeds the new owned profile.
  const authenticate = async (work: () => Promise<AuthenticationResult>) => {
    if (authenticationLock.current) throw new ApiError("request_in_progress");
    authenticationLock.current = true;
    const started = scope.generation;
    try {
      const result = await work();
      if (!scope.isCurrent(started)) throw new ApiError("session_expired", 401);
      transition.current = true;
      const next = scope.advance();
      await resetSessionQueries(client, "provider");
      await saveToken(result.token);
      client.setQueryData(queryKeys.providerSession(next), result.profile);
      setGeneration(next);
    } finally {
      transition.current = false;
      authenticationLock.current = false;
    }
  };
  const { refetch } = session;
  const refresh = useCallback(async () => {
    await refetch();
  }, [refetch]);
  const profile = session.data ?? null;
  return (
    <Context.Provider
      value={{
        profile,
        generation,
        isCurrentSession: () => scope.isCurrent(generation),
        loading: session.isPending,
        authError: session.error ? errorCode(session.error) : null,
        badges: {
          fundamental: !!profile?.badges.includes("fundamental"),
          safety: !!profile?.badges.includes("safety"),
        },
        refresh,
        setProfile: async (updated) => {
          // Workflows check their captured session before committing asynchronous
          // results. Resolve the active key here so signup can upload after creating
          // its new session without retaining the old guest key.
          const captured = scope.generation;
          const activeKey = queryKeys.providerSession(captured);
          if (
            updated.id !==
            client.getQueryData<ProviderProfile | null>(activeKey)?.id
          )
            return;
          await client.cancelQueries({ queryKey: activeKey, exact: true });
          if (!scope.isCurrent(captured)) return;
          client.setQueryData(activeKey, updated);
          void client.invalidateQueries({ queryKey: ["public", "providers"] });
        },
        register: (details) => authenticate(() => registerProvider(details)),
        signIn: (phone, password) =>
          authenticate(() => signInProvider(phone, password)),
        signOut: async () => {
          await signOutProvider();
          await expire();
        },
      }}
    >
      {children}
    </Context.Provider>
  );
}

export function useProviderSession() {
  const value = useContext(Context);
  if (!value)
    throw new Error("Provider session requires ProviderSessionProvider");
  return value;
}
