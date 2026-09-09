import { Text, View } from "react-native";
import tw from "twrnc";

import { Header, Screen } from "@/components/app-ui";
import Card from "@/components/ui/Card";
import { useI18n } from "@/context/i18n-context";
import { categories } from "@/data/app-data";

export default function HireScreen() {
  const { language, t } = useI18n();

  return (
    <Screen scroll>
      <Header title={t("hireSomeone")} subtitle={t("hireSubtitle")} />
      <View style={tw`gap-4`}>
        {categories.map((category) => (
          <Card
            key={category.name}
            option={{
              title: language === "bn" ? category.labelBn : category.name,
              detail:
                language === "bn"
                  ? category.descriptionBn
                  : category.description,
              image: category.image,
              route: {
                pathname: "/mechanics",
                params: { category: category.name },
              },
            }}
          />
        ))}
      </View>
      <View style={tw`mt-8 rounded-2xl bg-gray-50 p-4`}>
        <Text style={tw`text-sm leading-5 text-gray-600`}>
          {t("guestNoAccount")}
        </Text>
      </View>
    </Screen>
  );
}
