/**
 * Guest service-category chooser. Visible labels are translated, while navigation passes the stable API service key to location selection.
 */
import { View } from "react-native";
import tw from "twrnc";

import { AppText as Text, Header, Screen } from "@/components/app-ui";
import Card from "@/components/ui/Card";
import { useI18n } from "@/context/i18n-context";
import { categories, categoryLabel } from "@/data/app-data";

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
              title: categoryLabel(category.name, language),
              detail:
                language === "bn"
                  ? category.descriptionBn
                  : category.description,
              image: category.image,
              route: {
                pathname: "/location",
                params: { category: category.name },
              },
            }}
          />
        ))}
      </View>
      <View style={tw`mt-8 bg-gray-50 p-4`}>
        <Text style={tw`text-sm leading-5 text-gray-600`}>
          {t("guestNoAccount")}
        </Text>
      </View>
    </Screen>
  );
}
