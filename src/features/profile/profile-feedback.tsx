/**
 * Reusable profile workflow notices and demo-verification controls. Screens read
 * the stack-owned flow so save errors and partial photo saves remain visible on return.
 */
import { useI18n } from "@/context/i18n-context";
import { useProfileFlow } from "@/features/profile/profile-flow";
import { useIsFocused } from "expo-router";
import { View } from "react-native";
import tw from "twrnc";
import { AppText, Button } from "@/components/app-ui";
import { ErrorNotice } from "@/components/feedback";

export function ProfileFeedback() {
  const { error, feedback, busy, partialSave } = useProfileFlow();
  const { t } = useI18n();
  const focused = useIsFocused();
  // Retained hidden stack screens should not announce save feedback through
  // accessibility live regions while another profile step is visible.
  if (!focused) return null;
  return (
    <View>
      <ErrorNotice code={error} />
      {partialSave && (
        <AppText
          accessibilityRole="alert"
          style={tw`text-amber-900 bg-amber-50 p-4 leading-6`}
        >
          {t("profilePhotoPartial")}
        </AppText>
      )}
      {busy && (
        <AppText accessibilityRole="status" style={tw`text-gray-600 py-3`}>
          {t("loading")}
        </AppText>
      )}
      {feedback && (
        <AppText accessibilityRole="alert" style={tw`text-teal-800 py-3`}>
          {t(feedback)}
        </AppText>
      )}
    </View>
  );
}
export function ProfileVerification({ action = false }: { action?: boolean }) {
  const { profile, busy, verify } = useProfileFlow();
  const { t } = useI18n();
  return (
    <View style={tw`my-5 p-4 bg-amber-50 gap-3`}>
      <AppText style={tw`font-bold text-amber-900`}>
        {t(profile.demoVerified ? "verifiedDemo" : "demoVerification")}
      </AppText>
      <AppText style={tw`text-amber-900 leading-6`}>
        {t(profile.demoVerified ? "profileVisible" : "verificationExplanation")}
      </AppText>
      {action && !profile.demoVerified && (
        <Button
          label={t("verifyDemo")}
          disabled={busy}
          onPress={() => void verify()}
        />
      )}
    </View>
  );
}
