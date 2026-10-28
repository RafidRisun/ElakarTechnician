/**
 * Final registration screen previews an optional photo and invokes the flow-owned
 * submission. Account creation and photo retry/skip state survive this screen leaving.
 */
import { AppText, Button, Header, Screen } from "@/components/app-ui";
import { errorCode } from "@/lib/http/api-error";
import { ErrorNotice } from "@/components/feedback";
import { SignupGuard, SignupProgress } from "@/features/auth/signup-step";
import { useI18n } from "@/context/i18n-context";
import { useSignup } from "@/features/auth/signup-flow";
import { pickProfilePhoto } from "@/features/profile/profile-photo";
import { Image } from "expo-image";
import { usePreventRemove } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import tw from "twrnc";

export default function PhotoStep() {
  return (
    <SignupGuard step={4}>
      <PhotoContent />
    </SignupGuard>
  );
}
function PhotoContent() {
  const {
    draft,
    update,
    accountCreated,
    saving: busy,
    error: saveError,
    clearError,
    finish,
  } = useSignup();
  const { t } = useI18n();
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  usePreventRemove(busy, () => {});
  // The OS/browser picker can finish after navigation. Ignore its result when
  // this content unmounted; account/photo submission itself remains owned by the flow.
  const choose = async () => {
    if (busy) return;
    setError(null);
    clearError();
    try {
      const photo = await pickProfilePhoto();
      if (photo && mounted.current) update({ photo });
    } catch (e) {
      if (mounted.current) setError(errorCode(e));
    }
  };
  return (
    <Screen scroll>
      <SignupProgress step={5} />
      <Header title={t("signupPhotoTitle")} subtitle={t("signupPhotoHelp")} />
      <View style={tw`items-center mb-6`}>
        {draft.photo ? (
          <Image
            testID="signup-photo-preview"
            source={{ uri: draft.photo.uri }}
            accessibilityLabel={t("signupPhotoPreview")}
            style={tw`w-48 h-48`}
            contentFit="cover"
          />
        ) : (
          <View style={tw`w-48 h-48 bg-gray-100 items-center justify-center`}>
            <AppText style={tw`text-5xl text-gray-400`}>
              {draft.name.trim().charAt(0)}
            </AppText>
          </View>
        )}
      </View>
      <View style={tw`gap-3`}>
        <Button
          label={t("addPhoto")}
          onPress={() => void choose()}
          disabled={busy}
          variant="secondary"
        />
        <AppText style={tw`text-xs text-gray-500`}>{t("photoHint")}</AppText>
        {accountCreated && (
          <AppText style={tw`text-sm text-gray-700 leading-6`}>
            {t("signupPhotoRetry")}
          </AppText>
        )}
        <ErrorNotice code={error ?? saveError} />
        <Button
          label={
            busy ? t("loading") : t(accountCreated ? "retry" : "createProfile")
          }
          onPress={() => {
            setError(null);
            void finish(false);
          }}
          disabled={busy || !draft.photo}
        />
        <Button
          label={t("signupSkip")}
          onPress={() => {
            setError(null);
            void finish(true);
          }}
          disabled={busy}
          variant="secondary"
        />
      </View>
      <AppText style={tw`text-xs text-gray-500 leading-5 mt-5`}>
        {t("accountNotice")}
      </AppText>
    </Screen>
  );
}
