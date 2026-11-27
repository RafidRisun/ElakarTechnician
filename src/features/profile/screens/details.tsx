/**
 * Read-only Full Profile for the signed-in owner, including private fields and
 * legacy missing values. Edit enters the shared flow instead of creating a separate draft.
 */
import {
  AppText,
  Button,
  colors,
  HeadingText,
  Screen,
} from "@/components/app-ui";
import InfoIcon from "@/components/info-icon";
import type { InfoIconName } from "@/components/info-icon.types";
import { PrivateDetailsRead } from "@/components/private-details";
import { useI18n } from "@/context/i18n-context";
import { categoryLabel } from "@/data/app-data";
import {
  ProfileFeedback,
  ProfileVerification,
} from "@/features/profile/profile-feedback";
import { useProfileFlow } from "@/features/profile/profile-flow";
import { privateDetailsDraft } from "@/lib/private-details";
import { useRouter } from "expo-router";
import { View } from "react-native";
import tw from "twrnc";
import { ProfileSummary } from "../profile-overview";

export default function FullProfileScreen() {
  const { profile, busy, edit } = useProfileFlow();
  const { t, language } = useI18n();
  const router = useRouter();
  const fields: [InfoIconName, string, string][] = [
    ["name", t("fullName"), profile.name],
    ["phone", t("phoneNumber"), profile.phone],
    ["service", t("selectedService"), categoryLabel(profile.service, language)],
    ["area", t("approximateArea"), profile.area],
  ];
  return (
    <Screen scroll contentStyle={tw`pt-4`} footer={<ProfileFeedback />}>
      <HeadingText
        accessibilityRole="header"
        style={tw`text-2xl font-bold mb-5`}
      >
        {t("fullProfileTitle")}
      </HeadingText>
      <ProfileSummary profile={profile} />
      <View style={tw`gap-4 mt-6`}>
        {fields.map(([icon, label, value]) => (
          <View
            key={icon}
            testID={`profile-detail-${icon}`}
            style={tw`flex-row items-start gap-3`}
          >
            <InfoIcon name={icon} size={15} color={colors.urmi} />
            <View style={tw`flex-1 min-w-0`}>
              <AppText style={tw`text-xs text-gray-500 mb-1`}>{label}</AppText>
              <AppText selectable style={tw`text-base text-gray-800`}>
                {value || t("notProvided")}
              </AppText>
            </View>
          </View>
        ))}
      </View>
      <PrivateDetailsRead value={privateDetailsDraft(profile)} />
      <ProfileVerification />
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
