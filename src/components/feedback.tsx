import { useApp } from "@/context/app-context";
import { useI18n } from "@/context/i18n-context";
import { errorMessages } from "@/i18n/features";
import { ApiError } from "@/lib/api";
import { useRouter } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import tw from "twrnc";
import { AppText as Text, Button, Header, Screen } from "./app-ui";

export function errorCode(error: unknown) {
  return error instanceof ApiError ? error.code : "network_error";
}
export function ErrorNotice({ code }: { code: string | null }) {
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
export function SessionGate() {
  const { loading, authError, refresh } = useApp();
  const { t } = useI18n();
  const router = useRouter();
  return (
    <Screen scroll>
      <Header title={t("providerAccount")} />
      {loading ? (
        <Loading />
      ) : (
        <>
          <ErrorNotice code={authError} />
          {authError && (
            <Button
              label={t("retry")}
              onPress={() => void refresh()}
              variant="secondary"
            />
          )}
          <View style={tw`mt-4`}>
            <Button
              label={t("signin")}
              onPress={() => router.replace("/auth")}
            />
          </View>
        </>
      )}
    </Screen>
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
