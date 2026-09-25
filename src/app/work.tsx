import { useRouter } from "expo-router";
import { Text, View } from "react-native";
import tw from "twrnc";

import { Button, Header, InfoRow, Screen } from "@/components/app-ui";
import { useApp } from "@/context/app-context";
import { useI18n } from "@/context/i18n-context";

export default function WorkOnboardingScreen() {
  const router = useRouter();
  const { profile } = useApp();
  const { t } = useI18n();

  return (
    <Screen contentStyle={tw`justify-between`}>
      <View>
        <Header title={t("workTitle")} subtitle={t("workSubtitle")} />
        <View>
          <InfoRow
            icon="✎"
            title={t("registerTitle")}
            detail={t("registerDetail")}
          />
          <InfoRow
            icon="☎"
            title={t("nearbyCallsTitle")}
            detail={t("nearbyCallsDetail")}
          />
          <InfoRow icon="◇" title={t("trustTitle")} detail={t("trustDetail")} />
        </View>
      </View>
      <View style={tw`pb-3 gap-3`}>
        <Button
          label={profile ? t("returnProfile") : t("getStarted")}
          onPress={() => router.push(profile ? "/profile" : "/auth")}
        />
        <Text style={tw`text-xs text-center text-gray-400`}>
          {t("profileFewMinutes")}
        </Text>
      </View>
    </Screen>
  );
}
