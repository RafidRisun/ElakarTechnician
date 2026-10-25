import { BadgeType, ServiceCategory } from "@/data/app-data";
import {
  api,
  ApiError,
  loadToken,
  onSessionExpired,
  Point,
  ProviderProfile,
  saveToken,
} from "@/lib/api";
import {
  createContext,
  PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { PrivateDetails } from "@/lib/private-details";

type Registration = Point &
  PrivateDetails & {
    name: string;
    phone: string;
    password: string;
    service: ServiceCategory;
    area: string;
  };
type AppContextValue = {
  profile: ProviderProfile | null;
  loading: boolean;
  authError: string | null;
  badges: Record<BadgeType, boolean>;
  register: (details: Registration) => Promise<void>;
  signIn: (phone: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
  setProfile: (profile: ProviderProfile) => void;
};
const AppContext = createContext<AppContextValue | null>(null);
export function AppProvider({ children }: PropsWithChildren) {
  const [profile, setProfile] = useState<ProviderProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const generation = useRef(0);
  const refresh = useCallback(() => {
    const request = ++generation.current;
    return loadToken()
      .then(() => api<ProviderProfile>("/me"))
      .then((value) => {
        if (request === generation.current) {
          setProfile(value);
          setAuthError(null);
        }
      })
      .catch(async (error) => {
        if (request !== generation.current) return;
        if (error instanceof ApiError && error.status === 401) {
          setProfile(null);
          setAuthError(null);
          await saveToken(null);
        } else
          setAuthError(
            error instanceof ApiError ? error.code : "network_error",
          );
      })
      .finally(() => {
        if (request === generation.current) setLoading(false);
      });
  }, []);
  useEffect(() => {
    void refresh();
    const started = generation.current;
    const unsubscribe = onSessionExpired(() => setProfile(null));
    return () => {
      generation.current = started + 1;
      unsubscribe();
    };
  }, [refresh]);
  const value = useMemo<AppContextValue>(
    () => ({
      profile,
      loading,
      authError,
      refresh,
      setProfile,
      badges: {
        fundamental: !!profile?.badges.includes("fundamental"),
        safety: !!profile?.badges.includes("safety"),
      },
      register: async (details) => {
        generation.current++;
        const result = await api<{
          token: string | null;
          profile: ProviderProfile;
        }>("/auth/register", { method: "POST", body: details });
        await saveToken(result.token);
        setProfile(result.profile);
        setAuthError(null);
        setLoading(false);
      },
      signIn: async (phone, password) => {
        generation.current++;
        const result = await api<{
          token: string | null;
          profile: ProviderProfile;
        }>("/auth/login", { method: "POST", body: { phone, password } });
        await saveToken(result.token);
        setProfile(result.profile);
        setAuthError(null);
        setLoading(false);
      },
      signOut: async () => {
        generation.current++;
        await api("/auth/logout", { method: "POST" });
        await saveToken(null);
        setProfile(null);
      },
    }),
    [profile, loading, authError, refresh],
  );
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
export function useApp() {
  const value = useContext(AppContext);
  if (!value) throw new Error("useApp must be used inside AppProvider");
  return value;
}
