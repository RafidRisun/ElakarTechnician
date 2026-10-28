/**
 * Finish the guest Work/auth flow with Choose underneath Profile. Replacing only
 * the current screen leaves intro routes behind and makes Back bounce to Profile.
 */
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback } from "react";
import { Screen } from "@/components/app-ui";
import { Loading } from "@/components/feedback";

export function ProviderEntryRedirect() {
  const router = useRouter();
  useFocusEffect(
    useCallback(() => {
      // Dismiss through the root stack, including any nested signup steps. A
      // direct auth link gets Choose as a fallback before opening the profile.
      router.dismissTo("/choose");
      router.push("/profile");
    }, [router]),
  );
  return (
    <Screen>
      <Loading />
    </Screen>
  );
}
