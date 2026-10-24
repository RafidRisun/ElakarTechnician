import { Button, Screen } from "@/components/app-ui";
import { PendingBadgePayments } from '@/components/pending-badge-payments';
import {
  ProfileFeedback,
  ProfileVerification,
} from "@/components/profile-feedback";
import {
  ProfileHighlights,
  ProfileSummary,
} from "@/components/profile-overview";
import { useI18n } from "@/context/i18n-context";
import { useProfileFlow } from "@/context/profile-context";
import { useRouter } from "expo-router";
import { View } from "react-native";
import tw from "twrnc";

export default function ProfileOverviewScreen() {
  const { profile, busy, edit, logout } = useProfileFlow();
  const { t } = useI18n();
  const router = useRouter();
  return (
    <Screen scroll contentStyle={tw`pt-4`}>
      <ProfileSummary profile={profile} />
      <View style={tw`gap-3 mt-5`}>
        <Button
          label={t("viewFullProfile")}
          disabled={busy}
          onPress={() => router.push("/profile/details")}
        />
        <Button
          label={t("editProfile")}
          disabled={busy}
          variant="secondary"
          onPress={edit}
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
