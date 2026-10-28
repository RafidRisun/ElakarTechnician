/**
 * Shared account gate for protected feature screens. It shows restoration/retry
 * state and a sign-in action while the caller has no usable provider profile.
 */
import { useProviderSession } from "./provider-session";
import { useI18n } from "@/context/i18n-context";
import { useRouter } from "expo-router";
import { View } from "react-native";
import tw from "twrnc";
import { Button, Header, Screen } from "@/components/app-ui";
import { Loading, ErrorNotice } from "@/components/feedback";

export function SessionGate() {
  const { loading, authError, refresh } = useProviderSession();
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
