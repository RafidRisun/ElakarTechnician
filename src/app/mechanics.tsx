import { Image } from "expo-image";
import * as Linking from "expo-linking";
import { useLocalSearchParams } from "expo-router";
import { Pressable, Text, View } from "react-native";
import tw from "twrnc";

import { colors, Header, HeadingText, Screen } from "@/components/app-ui";
import { useI18n } from "@/context/i18n-context";
import {
  categories,
  mechanicsByCategory,
  ServiceCategory,
} from "@/data/app-data";

function isCategory(value: string): value is ServiceCategory {
  return categories.some((category) => category.name === value);
}

export default function MechanicsScreen() {
  const params = useLocalSearchParams<{ category?: string }>();
  const { formatNumber, language, t } = useI18n();
  const categoryParam = params.category;
  const category: ServiceCategory =
    typeof categoryParam === "string" && isCategory(categoryParam)
      ? categoryParam
      : "Electrician";
  const mechanics = mechanicsByCategory[category];
  const categoryDetails =
    categories.find((item) => item.name === category) ?? categories[0];

  return (
    <Screen scroll>
      <Header
        title={
          language === "bn" ? categoryDetails.labelBn : categoryDetails.name
        }
        subtitle={t("mechanicsAvailable", {
          count: formatNumber(mechanics.length),
        })}
      />
      <View style={tw`gap-4`}>
        {mechanics.map((mechanic) => (
          <View
            key={mechanic.name}
            style={[
              tw`p-4 bg-white`,
              {
                borderBottomWidth: 4,
                borderBottomColor: colors.urmi,
              },
            ]}
          >
            <View style={tw`flex-row`}>
              <Image
                source={mechanic.photo}
                contentFit="cover"
                transition={200}
                style={tw`w-20 h-20 rounded-2xl bg-gray-100`}
              />
              <View style={tw`flex-1 ml-4`}>
                <HeadingText style={tw`text-lg font-bold text-gray-950`}>
                  {language === "bn" ? mechanic.nameBn : mechanic.name}
                </HeadingText>
                <Text style={tw`text-sm text-gray-500 mt-1`}>
                  ⌖{" "}
                  {language === "bn" ? mechanic.locationBn : mechanic.location}
                </Text>
                <Text style={tw`text-sm font-medium text-gray-700 mt-2`}>
                  ★{" "}
                  {formatNumber(mechanic.rating, { maximumFractionDigits: 1 })}{" "}
                  · {formatNumber(mechanic.jobs)} {t("jobs")}
                </Text>
              </View>
            </View>

            <View style={tw`flex-row flex-wrap mt-4`}>
              {mechanic.badges.map((badge) => (
                <View
                  key={badge}
                  style={[
                    tw`rounded-full px-3 py-2 mr-2 mb-2`,
                    { backgroundColor: colors.accentSoft },
                  ]}
                >
                  <Text
                    style={[
                      tw`text-xs font-semibold`,
                      { color: colors.accent },
                    ]}
                  >
                    ✓ {t(badge)}
                  </Text>
                </View>
              ))}
            </View>

            <View
              style={tw`border-t border-gray-100 mt-2 pt-4 flex-row items-center`}
            >
              <View style={tw`flex-1`}>
                <Text style={tw`text-xs text-gray-400`}>
                  {t("phoneNumber")}
                </Text>
                <Text style={tw`text-base font-semibold text-gray-900 mt-1`}>
                  {mechanic.phone}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("callPerson", {
                  name: language === "bn" ? mechanic.nameBn : mechanic.name,
                })}
                onPress={() =>
                  Linking.openURL(`tel:${mechanic.phone.replace(/-/g, "")}`)
                }
                style={({ pressed }) => [
                  tw`h-12 rounded-full flex-row items-center justify-center px-5`,
                  { backgroundColor: colors.urmi },
                  pressed && tw`opacity-75`,
                ]}
              >
                <Text style={tw`text-base font-semibold text-white`}>
                  ☎ {t("call")}
                </Text>
              </Pressable>
            </View>
          </View>
        ))}
      </View>
    </Screen>
  );
}
