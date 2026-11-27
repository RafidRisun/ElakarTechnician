/**
 * Compact account overview connecting profile details, phone verification,
 * recoverable badge payments and learning modules through the authenticated profile flow.
 */
import { Button, Screen } from "@/components/app-ui";
import { PendingBadgePayments } from "@/features/learning/pending-badge-payments";
import {
  ProfileFeedback,
  ProfileVerification,
} from "@/features/profile/profile-feedback";
import {
  ProfileHighlights,
  ProfileSummary,
} from "@/features/profile/profile-overview";
import { useI18n } from "@/context/i18n-context";
import { useProfileFlow } from "@/features/profile/profile-flow";
import { useRouter } from "expo-router";
import { View } from "react-native";
import tw from "twrnc";

export default function ProfileOverviewScreen() {
  const { profile, busy, logout } = useProfileFlow();
  const { t } = useI18n();
  const router = useRouter();
  return (
    <Screen scroll keyboard contentStyle={tw`pt-4`}>
      <ProfileSummary profile={profile} />
      <View style={tw`gap-3 mt-5`}>
        <Button
          label={t("viewFullProfile")}
          disabled={busy}
          onPress={() => router.push("/profile/details")}
        />
      </View>
      <ProfileFeedback />
      <ProfileVerification action />
      <PendingBadgePayments disabled={busy} />
      <ProfileHighlights
        profile={profile}
        disabled={busy}
        onUnlock={(badge) =>
          router.push({ pathname: "/badge-intro", params: { badge } })
        }
      />
      <View style={tw`border-t border-gray-200 mt-6 pt-6 gap-3`}>
        <Button
          label={t("signOut")}
          disabled={busy}
          variant="danger"
          onPress={() => void logout()}
        />
      </View>
    </Screen>
  );
}
