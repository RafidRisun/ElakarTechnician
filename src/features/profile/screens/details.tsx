/**
 * Read-only Full Profile for the signed-in owner, including private fields and
 * legacy missing values. Edit enters the shared flow instead of creating a separate draft.
 */
import { AppText, Button, HeadingText, Screen } from "@/components/app-ui";
import { PrivateDetailsRead } from "@/components/private-details";
import {
  ProfileFeedback,
  ProfileVerification,
} from "@/features/profile/profile-feedback";
import { useI18n } from "@/context/i18n-context";
import { useProfileFlow } from "@/features/profile/profile-flow";
import { categoryLabel } from "@/data/app-data";
import { privateDetailsDraft } from "@/lib/private-details";
import { useRouter } from "expo-router";
import { View } from "react-native";
import tw from "twrnc";

export default function FullProfileScreen() {
  const { profile, busy, edit } = useProfileFlow();
  const { t, language } = useI18n();
  const router = useRouter();
  const fields = [
    [t("fullName"), profile.name],
    [t("phoneNumber"), profile.phone],
    [t("selectedService"), categoryLabel(profile.service, language)],
    [t("approximateArea"), profile.area],
  ];
  return (
    <Screen scroll contentStyle={tw`pt-4`}>
      <HeadingText
        accessibilityRole="header"
        style={tw`text-2xl font-bold mb-5`}
      >
        {t("fullProfileTitle")}
      </HeadingText>
      <ProfileFeedback />
      <View style={tw`gap-4`}>
        {fields.map(([label, value]) => (
          <View key={label}>
            <AppText style={tw`text-xs text-gray-500 mb-1`}>{label}</AppText>
            <AppText selectable style={tw`text-base text-gray-800`}>
              {value || t("notProvided")}
            </AppText>
          </View>
        ))}
      </View>
      <ProfileVerification />
      <HeadingText accessibilityRole="header" style={tw`text-lg font-bold`}>
        {t("personalInformation")}
      </HeadingText>
      <AppText style={tw`text-xs text-gray-500 leading-5 mt-2`}>
        {t("privateDetailsHelp")}
      </AppText>
      <PrivateDetailsRead value={privateDetailsDraft(profile)} />
      <View style={tw`gap-3 mt-6`}>
        <Button label={t("editProfile")} disabled={busy} onPress={edit} />
        <Button
          label={t("returnProfile")}
          disabled={busy}
          variant="secondary"
          onPress={() => router.dismissTo("/profile")}
        />
      </View>
    </Screen>
  );
}
