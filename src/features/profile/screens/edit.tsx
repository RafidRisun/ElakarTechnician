/**
 * Binds profile form controls and photo preview to the stack-owned working draft.
 * Save, Cancel and Change Location delegate lifecycle decisions to ProfileFlowProvider.
 */
import {
  AppText,
  Button,
  Field,
  HeadingText,
  Screen,
} from "@/components/app-ui";
import { PrivateDetailsForm } from "@/components/private-details";
import { ProfileFeedback } from "@/features/profile/profile-feedback";
import { ProfileSummary } from "@/features/profile/profile-overview";
import { useI18n } from "@/context/i18n-context";
import { useProfileFlow } from "@/features/profile/profile-flow";
import { View } from "react-native";
import tw from "twrnc";

export default function EditProfileScreen() {
  const {
    profile,
    draft,
    busy,
    update,
    cancel,
    save,
    photo,
    selectedPhoto,
    changeLocation,
  } = useProfileFlow();
  const { t } = useI18n();
  return (
    <Screen scroll keyboard contentStyle={tw`pt-4`}>
      <HeadingText
        accessibilityRole="header"
        style={tw`text-2xl font-bold mb-5`}
      >
        {t("editProfile")}
      </HeadingText>
      <View testID="profile-editor-summary">
        <View testID={selectedPhoto ? "profile-photo-preview" : undefined}>
          <ProfileSummary profile={profile} photoPreview={selectedPhoto?.uri} />
        </View>
      </View>
      <View style={tw`gap-3 my-5`}>
        <Button
          label={t("addPhoto")}
          disabled={busy}
          variant="secondary"
          onPress={() => void photo()}
        />
        <AppText style={tw`text-xs text-gray-600 leading-5`}>
          {t("profilePhotoSaveHelp")}
        </AppText>
        <AppText style={tw`text-xs text-gray-500`}>{t("photoHint")}</AppText>
      </View>
      <ProfileFeedback />
      <Field
        label={t("fullName")}
        value={draft.name}
        onChangeText={(name) => update({ name })}
        maxLength={100}
        editable={!busy}
      />
      <Field
        label={t("approximateArea")}
        value={draft.area}
        onChangeText={(area) => update({ area })}
        maxLength={160}
        editable={!busy}
      />
      <PrivateDetailsForm value={draft} onChange={update} disabled={busy} />
      <AppText style={tw`text-gray-500 leading-6`}>
        {t("publicLocationNote")}
      </AppText>
      <Button
        label={t("profileChangeLocation")}
        variant="secondary"
        disabled={busy}
        onPress={changeLocation}
      />
      <View style={tw`gap-3 mt-4`}>
        <Button
          label={t("save")}
          disabled={busy || !draft.location}
          onPress={() => void save()}
        />
        <Button
          label={t("cancel")}
          disabled={busy}
          variant="text"
          onPress={cancel}
        />
      </View>
    </Screen>
  );
}
