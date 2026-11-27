import { AppText, Button, Field } from "@/components/app-ui";
import { useI18n } from "@/context/i18n-context";
import { Platform, View } from "react-native";
import tw from "twrnc";
import type { SmsChallengeState } from "./use-phone-verification";

export function SmsCodeFields({
  phone,
  sms,
  busy,
  onSend,
  passwordReset = false,
}: {
  phone: string;
  sms: SmsChallengeState;
  busy: boolean;
  onSend: () => void;
  passwordReset?: boolean;
}) {
  const { t, formatNumber } = useI18n();
  return (
    <View style={tw`gap-3`}>
      {!passwordReset && (
        <AppText style={tw`text-sm leading-6 text-gray-700`}>
          {t("otpDestination", { phone })}
        </AppText>
      )}
      <Button
        label={
          sms.resendSeconds > 0
            ? t("otpResendWait", { seconds: formatNumber(sms.resendSeconds) })
            : t(sms.challenge ? "otpResend" : "otpSend")
        }
        variant="secondary"
        disabled={busy || sms.resendSeconds > 0}
        onPress={onSend}
      />
      {sms.challenge && (
        <>
          <AppText
            accessibilityLiveRegion="polite"
            style={tw`text-sm leading-6 text-gray-700`}
          >
            {t(
              sms.expired
                ? "otpExpiredHelp"
                : sms.challenge.delivery === "unknown"
                  ? "otpDeliveryUnknown"
                  : passwordReset
                    ? "resetCodeHelp"
                    : "otpSentHelp",
            )}
          </AppText>
          {!sms.expired && (
            <Field
              label={t("otpCode")}
              value={sms.code}
              onChangeText={sms.setCode}
              maxLength={6}
              keyboardType="number-pad"
              autoComplete={
                Platform.OS === "android" ? "sms-otp" : "one-time-code"
              }
              textContentType="oneTimeCode"
              editable={!busy}
            />
          )}
        </>
      )}
    </View>
  );
}
