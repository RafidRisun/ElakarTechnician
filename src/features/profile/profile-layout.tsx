/**
 * Gates the profile route stack on the provider session and refreshes on focus.
 * One account-keyed flow provider retains edits while moving between its child screens.
 */
import { Stack, useFocusEffect } from "expo-router";
import { useCallback } from "react";
import { SessionGate } from "@/features/auth/session-gate";

import { useProviderSession } from "@/features/auth/provider-session";
import { ProfileFlowProvider } from "@/features/profile/profile-flow";

export default function ProfileLayout() {
  const { profile, loading, refresh } = useProviderSession();
  const providerId = profile?.id;
  useFocusEffect(
    useCallback(() => {
      if (providerId) void refresh();
    }, [providerId, refresh]),
  );
  if (loading || !profile) return <SessionGate />;
  // The provider ID key remounts drafts on account changes; ordinary profile
  // refreshes for the same account keep the existing workflow instance.
  return (
    <ProfileFlowProvider key={profile.id} profile={profile}>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: "#ffffff" },
        }}
      />
    </ProfileFlowProvider>
  );
}
