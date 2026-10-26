import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { adminApi, AdminApiError } from '@/lib/admin-api';
import type { AdminUser } from '@/lib/admin-model';

type AdminContextValue = {
  user: AdminUser | null; loading: boolean; error: unknown;
  reloadSession: () => Promise<void>; login: (username: string, password: string) => Promise<AdminUser>;
  logout: () => Promise<void>; changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  navigate: (action: () => void) => void;
  setNavigationGuard: (guard: ((action: () => void) => void) | null) => void;
};
const AdminContext = createContext<AdminContextValue | null>(null);
export function AdminProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(Platform.OS === 'web');
  const [error, setError] = useState<unknown>(null);
  const guard = useRef<((action: () => void) => void) | null>(null);
  const restoreSession = useCallback((signal?: AbortSignal) => adminApi<AdminUser>('/session', { signal })
    .then(next => { if (!signal?.aborted) setUser(next); })
    .catch(e => { if (!signal?.aborted) { if (e instanceof AdminApiError && e.status === 401) setUser(null); else setError(e); } })
    .finally(() => { if (!signal?.aborted) setLoading(false); }), []);
  const reloadSession = useCallback(async () => { setLoading(true); setError(null); await restoreSession(); }, [restoreSession]);
  useEffect(() => { const controller = new AbortController(); if (Platform.OS === 'web') void restoreSession(controller.signal); return () => controller.abort(); }, [restoreSession]);
  const login = useCallback(async (username: string, password: string) => {
    const next = await adminApi<AdminUser>('/login', { method: 'POST', body: { username: username.trim(), password } });
    setUser(next); return next;
  }, []);
  const logout = useCallback(async () => {
    try { await adminApi<void>('/logout', { method: 'POST' }); }
    catch (e) { if (!(e instanceof AdminApiError) || e.status !== 401) throw e; }
    setUser(null);
  }, []);
  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    setUser(await adminApi<AdminUser>('/password', { method: 'POST', body: { currentPassword, newPassword } }));
  }, []);
  const navigate = useCallback((action: () => void) => { if (guard.current) guard.current(action); else action(); }, []);
  const setNavigationGuard = useCallback((next: ((action: () => void) => void) | null) => { guard.current = next; }, []);
  const value = useMemo(() => ({ user, loading, error, reloadSession, login, logout, changePassword, navigate, setNavigationGuard }),
    [user, loading, error, reloadSession, login, logout, changePassword, navigate, setNavigationGuard]);
  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
}
export function useAdmin() {
  const value = useContext(AdminContext);
  if (!value) throw new Error('useAdmin requires AdminProvider');
  return value;
}
