/**
 * Reusable profile workflow notices and phone verification controls. Screens read
 * the stack-owned flow so save errors and partial photo saves remain visible on return.
 */
import { useI18n } from "@/context/i18n-context";
import { useProfileFlow } from "@/features/profile/profile-flow";
import { useIsFocused } from "expo-router";
import { View } from "react-native";
import tw from "twrnc";
import { AppText, Button } from "@/components/app-ui";
import { ErrorNotice, Loading } from "@/components/feedback";
import { SmsCodeFields } from "@/features/auth/sms-code-fields";

export function ProfileFeedback() {
  const { error, feedback, busy, saving, partialSave } = useProfileFlow();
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
      {busy && !feedback && (
        <AppText
          role="status"
          accessibilityLiveRegion="polite"
          style={tw`text-gray-700 py-2`}
        >
          {t(saving ? "profileSaving" : "loading")}
        </AppText>
      )}
      {feedback && (
        <AppText
          role="status"
          accessibilityLiveRegion="polite"
          style={tw`text-teal-900 bg-teal-50 font-semibold p-3`}
        >
          {t(feedback)}
        </AppText>
      )}
    </View>
  );
}
export function ProfileVerification({ action = false }: { action?: boolean }) {
  const {
    profile,
    busy,
    verify,
    verificationMode,
    modeError,
    reloadMode,
    sms,
    sendCode,
  } = useProfileFlow();
  const { t } = useI18n();
  if (!verificationMode)
    return modeError ? (
      <View style={tw`my-5 gap-3`}>
        <ErrorNotice code={modeError} />
        <Button label={t("retry")} onPress={reloadMode} variant="secondary" />
      </View>
    ) : (
      <Loading />
    );
  if (verificationMode === "sms")
    return (
      <View style={tw`my-5 p-4 gap-3 bg-gray-50`}>
        <AppText style={tw`font-bold text-gray-900`}>
          {t(profile.phoneVerified ? "otpVerified" : "otpVerify")}
        </AppText>
        <AppText style={tw`text-gray-700 leading-6`}>
          {t(profile.phoneVerified ? "profileVisible" : "otpProfileHidden")}
        </AppText>
        {action && !profile.phoneVerified && (
          <>
            <SmsCodeFields
              phone={profile.phone}
              sms={sms}
              busy={busy}
              onSend={() => void sendCode()}
            />
            {sms.challenge && (
              <Button
                label={t("otpVerify")}
                disabled={busy || !sms.ready}
                onPress={() => void verify()}
              />
            )}
          </>
        )}
      </View>
    );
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
