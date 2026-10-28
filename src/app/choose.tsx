/**
 * Customer/provider entry choice. Customers continue as guests; the Work option uses restored account state to send returning providers to their profile.
 */
import { View } from "react-native";
import tw from "twrnc";

import { AppText as Text, Screen } from "@/components/app-ui";
import Card from "@/components/ui/Card";
import { useI18n } from "@/context/i18n-context";
import { useProviderSession } from "@/features/auth/provider-session";
import { Image } from "expo-image";

export default function ChooseScreen() {
  const { t } = useI18n();
  const { profile, loading, authError } = useProviderSession();
  // A missing profile during restoration is not yet a known guest. The Work flow
  // resolves loading/errors before choosing its introduction or returning profile.
  const options = [
    {
      title: t("hireSomeone"),
      detail: t("hireDetail"),
      image: require("../../assets/generated/technicians/phone-dialer-spark-right-hand-white.png"),
      route: "/hire" as const,
    },
    {
      title: t("work"),
      detail: t("workDetail"),
      image: require("../../assets/generated/technicians/safety-hat-wrench-white.png"),
      route:
        profile && !loading && !authError
          ? ("/profile" as const)
          : ("/work" as const),
    },
  ];

  return (
    <Screen contentStyle={tw`justify-between mt-4 pb-4`}>
      <View style={tw`gap-6`}>
        {/* <HeadingText
          style={tw`text-4xl font-bold tracking-tight text-gray-950 mt-3 pt-3`}
        >
          {t("whatDoYouNeed")}
        </HeadingText> */}
        <View style={tw`w-43 h-43 self-center mb-4`}>
          <Image
            source={require("../../assets/images/logo.png")}
            style={tw`w-full h-full`}
            contentFit="contain"
          />
        </View>
        {options.map((option) => (
          <Card key={option.title} option={option} />
        ))}
      </View>

      <Text style={tw`text-center text-xs text-gray-400`}>
        {t("nearbySlogan")}
      </Text>
    </Screen>
  );
}
