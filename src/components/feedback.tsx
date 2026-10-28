/**
 * Reusable loading, error and unavailable-course views.
 * Callers supply error codes/state; this module translates those codes without starting requests or changing authentication.
 */
import { useI18n } from "@/context/i18n-context";
import { errorMessages } from "@/i18n/features";
import { ActivityIndicator, View } from "react-native";
import tw from "twrnc";
import { AppText as Text } from "./app-ui";

export function ErrorNotice({ code }: { code: string | null }) {
  // Unknown codes get a generic translated fallback; raw server exceptions never
  // need to become user-facing text. The alert role announces changed feedback.
  const { language, t } = useI18n();
  if (!code) return null;
  return (
    <Text
      accessibilityRole="alert"
      style={tw`text-red-700 bg-red-50 p-4 my-3 leading-6`}
    >
      {errorMessages[code]?.[language === "bn" ? 1 : 0] || t("errors")}
    </Text>
  );
}
export function Loading() {
  const { t } = useI18n();
  return (
    <View style={tw`p-8 items-center gap-3`}>
      <ActivityIndicator color="#265F8A" />
      <Text style={tw`text-gray-500`}>{t("loading")}</Text>
    </View>
  );
}
export function EmptyCourse() {
  const { t } = useI18n();
  return (
    <View style={tw`bg-gray-50 p-6 gap-3`}>
      <Text style={tw`text-xl font-bold text-gray-800`}>
        {t("contentEmpty")}
      </Text>
      <Text style={tw`text-base leading-6 text-gray-600`}>
        {t("contentEmptyDetail")}
      </Text>
    </View>
  );
}
