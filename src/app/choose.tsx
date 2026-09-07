import { useRouter } from "expo-router";
import { Pressable, Text, View } from "react-native";
import tw from "twrnc";

import { colors, LanguageToggle, Screen } from "@/components/app-ui";
import { useI18n } from "@/context/i18n-context";
import { Image } from "expo-image";

export default function ChooseScreen() {
  const router = useRouter();
  const { t } = useI18n();
  const options = [
    {
      title: t("hireSomeone"),
      detail: t("hireDetail"),
      icon: "⌕",
      route: "/hire" as const,
    },
    {
      title: t("work"),
      detail: t("workDetail"),
      icon: "⚒",
      route: "/work" as const,
    },
  ];

  return (
    <Screen contentStyle={tw`justify-between pt-10 pb-4`}>
      <View>
        <View style={tw`flex-row items-start justify-between`}>
          <Image
            source={require("../../assets/images/logo.png")}
            style={tw`w-20 h-20 mb-4`}
            contentFit="contain"
          />
          <LanguageToggle />
        </View>
        <Text
          style={tw`text-4xl font-bold tracking-tight text-gray-950 mt-3 pt-3`}
        >
          {t("whatDoYouNeed")}
        </Text>
        <Text style={tw`text-base text-gray-500 mt-3`}>{t("chooseUse")}</Text>
      </View>

      <View style={tw`gap-3 my-10`}>
        {options.map((option) => (
          <Pressable
            key={option.title}
            accessibilityRole="button"
            onPress={() => router.push(option.route)}
            style={({ pressed }) => [
              tw`flex-row items-center border border-gray-200 rounded-3xl p-5 bg-white`,
              pressed && tw`bg-gray-50 opacity-80`,
            ]}
          >
            <View
              style={[
                tw`w-14 h-14 rounded-2xl items-center justify-center mr-4`,
                { backgroundColor: colors.accentSoft },
              ]}
            >
              <Text style={tw`text-2xl`}>{option.icon}</Text>
            </View>
            <View style={tw`flex-1`}>
              <Text style={tw`text-xl font-semibold text-gray-950`}>
                {option.title}
              </Text>
              <Text style={tw`text-sm text-gray-500 mt-1`}>
                {option.detail}
              </Text>
            </View>
            <Text style={tw`text-2xl text-gray-400`}>›</Text>
          </Pressable>
        ))}
      </View>

      <Text style={tw`text-center text-xs text-gray-400`}>
        {t("nearbySlogan")}
      </Text>
    </Screen>
  );
}
