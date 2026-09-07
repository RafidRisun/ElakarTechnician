import { createContext, PropsWithChildren, useContext, useMemo, useState } from 'react';

import { BadgeType, ServiceCategory } from '@/data/app-data';

export type ProviderProfile = {
  name: string;
  address: string;
  phone: string;
  workshopAddress: string;
  gender: string;
  dateOfBirth: string;
  service: ServiceCategory;
};

const sampleProfile: ProviderProfile = {
  name: 'Rafiq Hasan',
  address: 'Block C, Mirpur 10, Dhaka',
  phone: '01712-345678',
  workshopAddress: 'Rafiq Electric Works, Mirpur 10',
  gender: 'Male',
  dateOfBirth: '15/04/1993',
  service: 'Electrician',
};

type AppContextValue = {
  profile: ProviderProfile;
  badges: Record<BadgeType, boolean>;
  register: (profile: ProviderProfile) => void;
  signInDemo: (phone: string) => void;
  unlockBadge: (badge: BadgeType) => void;
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: PropsWithChildren) {
  const [profile, setProfile] = useState(sampleProfile);
  const [badges, setBadges] = useState<Record<BadgeType, boolean>>({
    fundamental: false,
    safety: false,
  });

  const value = useMemo<AppContextValue>(
    () => ({
      profile,
      badges,
      register: (nextProfile) => {
        setProfile(nextProfile);
        setBadges({ fundamental: false, safety: false });
      },
      signInDemo: (phone) => setProfile((current) => ({ ...current, phone: phone || current.phone })),
      unlockBadge: (badge) => setBadges((current) => ({ ...current, [badge]: true })),
    }),
    [badges, profile],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const value = useContext(AppContext);
  if (!value) throw new Error('useApp must be used inside AppProvider');
  return value;
}
