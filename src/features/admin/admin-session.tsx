/**
 * Owns the separate web administrator session, realm generation and navigation
 * guard. Expiry may retain a recovery owner so the mounted editor can protect its local draft.
 */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  PropsWithChildren,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";
import { Platform } from "react-native";
import { queryKeys } from "@/lib/query/keys";
import { resetSessionQueries } from "@/lib/query/session-scope";
import {
  AdminApiError,
  changeAdminPassword,
  getAdminSession,
  loginAdmin,
  logoutAdmin,
} from "./admin-api";
import { adminSessionScope } from "./admin-cache";
import type { AdminUser } from "./admin-model";

type AdminContextValue = {
  user: AdminUser | null;
  loading: boolean;
  error: unknown;
  generation: number;
  recoveryOwnerId: string | null;
  isCurrentGeneration: (generation: number) => boolean;
  reloadSession: () => Promise<void>;
  login: (username: string, password: string) => Promise<AdminUser>;
  logout: () => Promise<void>;
  changePassword: (
    currentPassword: string,
    newPassword: string,
  ) => Promise<void>;
  navigate: (action: () => void) => void;
  setNavigationGuard: (guard: ((action: () => void) => void) | null) => void;
};
const AdminContext = createContext<AdminContextValue | null>(null);

function staleSession(): Error {
  const error = new Error("Session changed");
  error.name = "AbortError";
  return error;
}

export function AdminProvider({ children }: PropsWithChildren) {
  const client = useQueryClient();
  const scope = adminSessionScope(client);
  const [generation, setGeneration] = useState(scope.generation);
  const [recoveryOwnerId, setRecoveryOwnerId] = useState<string | null>(null);
  const guard = useRef<((action: () => void) => void) | null>(null);
  const writeLock = useRef(false);
  // Remember only who owned the active session for expiry recovery. This is
  // not an authenticated fallback: user still comes from the current-generation Query.
  const lastUser = useRef<AdminUser | null>(
    client.getQueryData<AdminUser | null>(queryKeys.adminSession(generation)) ??
      null,
  );
  const replaceSession = useCallback(
    async (
      next: AdminUser | null,
      captured: number,
      recoveryOwner: string | null = null,
    ) => {
      if (!scope.isCurrent(captured)) throw staleSession();
      setRecoveryOwnerId(recoveryOwner);
      // Revoke old writes as soon as expiry is known, before awaiting cancellation.
      const nextGeneration = scope.advance();
      await resetSessionQueries(client, "admin");
      if (!scope.isCurrent(nextGeneration)) throw staleSession();
      client.setQueryData(queryKeys.adminSession(nextGeneration), next);
      lastUser.current = next;
      setGeneration(nextGeneration);
    },
    [client, scope],
  );
  const session = useQuery({
    queryKey: queryKeys.adminSession(generation),
    enabled: Platform.OS === "web",
    queryFn: async ({ signal }) => {
      try {
        const next = await getAdminSession(signal);
        if (!scope.isCurrent(generation)) throw staleSession();
        lastUser.current = next;
        return next;
      } catch (error) {
        if (
          scope.isCurrent(generation) &&
          error instanceof AdminApiError &&
          error.status === 401
        ) {
          // Known-session expiry preserves an owner hint while removing private Query
          // data. The shell hides the mounted editor until login proves whether that owner returned.
          const ownerId = lastUser.current?.id;
          if (ownerId) await replaceSession(null, generation, ownerId);
          return null;
        }
        throw error;
      }
    },
  });
  const user = scope.isCurrent(generation) ? (session.data ?? null) : null;
  const { refetch } = session;
  const reloadSession = useCallback(async () => {
    await refetch();
  }, [refetch]);
  const login = useCallback(
    async (username: string, password: string) => {
      if (writeLock.current) throw new AdminApiError("request_in_progress");
      writeLock.current = true;
      const captured = scope.generation;
      try {
        const next = await loginAdmin(username, password);
        await replaceSession(next, captured);
        return next;
      } finally {
        writeLock.current = false;
      }
    },
    [replaceSession, scope],
  );
  // An already-expired logout is still a successful local session removal.
  // Other transport failures leave the session intact so the user can retry.
  const logout = useCallback(async () => {
    if (writeLock.current) throw new AdminApiError("request_in_progress");
    writeLock.current = true;
    const captured = scope.generation;
    try {
      try {
        await logoutAdmin();
      } catch (error) {
        if (!(error instanceof AdminApiError) || error.status !== 401)
          throw error;
      }
      await replaceSession(null, captured);
    } finally {
      writeLock.current = false;
    }
  }, [replaceSession, scope]);
  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      if (writeLock.current) throw new AdminApiError("request_in_progress");
      writeLock.current = true;
      const captured = scope.generation;
      try {
        await replaceSession(
          await changeAdminPassword(currentPassword, newPassword),
          captured,
        );
      } finally {
        writeLock.current = false;
      }
    },
    [replaceSession, scope],
  );
  // Shell links/sign-out consult the editor's current dirty/busy guard. A ref
  // lets the mounted editor install or remove that guard without owning the shell.
  const navigate = useCallback((action: () => void) => {
    if (guard.current) guard.current(action);
    else action();
  }, []);
  const setNavigationGuard = useCallback(
    (next: ((action: () => void) => void) | null) => {
      guard.current = next;
    },
    [],
  );
  const isCurrentGeneration = useCallback(
    (captured: number) => scope.isCurrent(captured),
    [scope],
  );
  const value = useMemo(
    () => ({
      user,
      generation,
      recoveryOwnerId,
      isCurrentGeneration,
      loading: Platform.OS === "web" && session.isPending,
      error: session.error,
      reloadSession,
      login,
      logout,
      changePassword,
      navigate,
      setNavigationGuard,
    }),
    [
      user,
      generation,
      recoveryOwnerId,
      isCurrentGeneration,
      session.isPending,
      session.error,
      reloadSession,
      login,
      logout,
      changePassword,
      navigate,
      setNavigationGuard,
    ],
  );
  return (
    <AdminContext.Provider value={value}>{children}</AdminContext.Provider>
  );
}
export function useAdmin() {
  const value = useContext(AdminContext);
  if (!value) throw new Error("useAdmin requires AdminProvider");
  return value;
}
