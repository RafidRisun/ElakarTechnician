/**
 * Registration step 3 uses the existing bilingual service cards to select the
 * canonical service key in the signup draft and open map selection.
 */
import { Header, Screen } from "@/components/app-ui";
import { SignupGuard, SignupProgress } from "@/features/auth/signup-step";
import Card from "@/components/ui/Card";
import { useI18n } from "@/context/i18n-context";
import { useSignup } from "@/features/auth/signup-flow";
import { categories, categoryLabel } from "@/data/app-data";
import { useRouter } from "expo-router";
import { View } from "react-native";
import tw from "twrnc";

export default function ServiceStep() {
  const { language, t } = useI18n();
  const { draft, update } = useSignup();
  const router = useRouter();
  return (
    <SignupGuard step={2}>
      <Screen scroll>
        <SignupProgress step={3} />
        <Header title={t("yourService")} subtitle={t("signupServiceHelp")} />
        <View style={tw`gap-4`}>
          {categories.map((category) => (
            <Card
              key={category.name}
              selected={draft.service === category.name}
              option={{
                title: categoryLabel(category.name, language),
                detail:
                  language === "bn"
                    ? category.descriptionBn
                    : category.description,
                image: category.image,
              }}
              onPress={() => {
                update({ service: category.name });
                router.push("/auth/location");
              }}
            />
          ))}
        </View>
      </Screen>
    </SignupGuard>
  );
}
