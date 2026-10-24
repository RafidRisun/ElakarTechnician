import {
  AppText as Text,
  Button,
  Field,
  HeadingText,
  Screen,
} from "@/components/app-ui";
import { PrivateDetailsForm, PrivateDetailsRead } from "@/components/private-details";
import { normalizePrivateDetails, privateDetailsDraft, privateDetailsError } from "@/lib/private-details";
import { errorCode, ErrorNotice, SessionGate } from "@/components/feedback";
import LocationPicker from "@/components/location-picker";
import { ProfileHighlights, ProfileSummary } from "@/components/profile-overview";
import { useApp } from "@/context/app-context";
import { useI18n } from "@/context/i18n-context";
import { api, ApiError, Point, ProviderProfile } from "@/lib/api";
import { pickProfilePhoto, uploadProfilePhoto } from "@/lib/profile-photo";
import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import { Pressable, View } from "react-native";
import tw from "twrnc";

export default function ProfileScreen() {
  const { profile } = useApp();
  if (!profile) return <SessionGate />;
  return <ProfileContent key={profile.id} profile={profile} />;
}
function ProfileContent({ profile }: { profile: ProviderProfile }) {
  const { setProfile, signOut } = useApp();
  const { t } = useI18n();
  const router = useRouter();
  const [showDetails, setShowDetails] = useState(false);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(profile.name);
  const [details, setDetails] = useState(() => privateDetailsDraft(profile));
  const submitting = useRef(false);
  const [area, setArea] = useState(profile.area);
  const [location, setLocation] = useState<Point | null>(profile);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const action = async (work: () => Promise<void>) => {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      await work();
    } catch (e) {
      setError(errorCode(e));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };
  const choosePhoto = async () => {
    const photo = await pickProfilePhoto();
    if (photo) setProfile(await uploadProfilePhoto(photo));
  };
  return (
    <Screen scroll keyboard contentStyle={tw`pt-4`}>
      <ProfileSummary profile={profile} />
      {!profile.demoVerified && (
        <Text style={tw`text-xs text-amber-900 leading-5 mt-3`}>{t("profileHidden")}</Text>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: showDetails, disabled: busy }}
        disabled={busy}
        onPress={() => {
          setShowDetails(!showDetails);
          setEditing(false);
        }}
        style={({ pressed }) => [
          tw`self-center min-h-11 px-4 py-3 my-3 justify-center`,
          (pressed || busy) && tw`opacity-50`,
        ]}
      >
        <Text style={tw`text-sm text-gray-800 underline`}>
          {t(showDetails ? "hideFullProfile" : "viewFullProfile")}
        </Text>
      </Pressable>
      <ErrorNotice code={error} />
      {saved && (
        <Text accessibilityRole="alert" style={tw`text-teal-800 mb-4`}>
          {t("profileSaved")}
        </Text>
      )}
      {showDetails && (
        <View style={tw`border-t border-gray-200 pt-5 pb-6`}>
          <HeadingText accessibilityRole="header" style={tw`text-lg font-bold mb-3`}>
            {t("personalInformation")}
          </HeadingText>
          <Text style={tw`text-xs text-gray-500 mb-1`}>{t("phoneNumber")}</Text>
          <Text selectable style={tw`text-sm text-gray-800`}>{profile.phone}</Text>
          {!editing && <PrivateDetailsRead value={privateDetailsDraft(profile)} />}
          <View style={tw`my-5 p-5 bg-amber-50 gap-3`}>
            <Text style={tw`font-bold text-amber-900`}>
              {profile.demoVerified ? t("verifiedDemo") : t("demoVerification")}
            </Text>
            <Text style={tw`text-amber-900 leading-6`}>
              {profile.demoVerified
                ? t("profileVisible")
                : t("verificationExplanation")}
            </Text>
            {!profile.demoVerified && (
              <Button
                label={t("verifyDemo")}
                disabled={busy}
                onPress={() =>
                  void action(async () => {
                    setProfile(
                      await api<ProviderProfile>("/me/verify-demo", {
                        method: "POST",
                        body: { confirmSimulation: true },
                      }),
                    );
                  })
                }
              />
            )}
          </View>
          {editing ? (
            <View>
              <Field
                label={t("fullName")}
                value={name}
                onChangeText={setName}
                maxLength={100}
                editable={!busy}
              />
              <Field
                label={t("approximateArea")}
                value={area}
                onChangeText={setArea}
                maxLength={160}
                editable={!busy}
              />
              <PrivateDetailsForm value={details} onChange={fields => setDetails(current => ({ ...current, ...fields }))} disabled={busy} />
              <Text style={tw`text-gray-500 leading-6`}>
                {t("publicLocationNote")}
              </Text>
              <LocationPicker value={location} onChange={setLocation} />
              <View style={tw`gap-3`}>
                <Button
                  label={busy ? t("loading") : t("save")}
                  disabled={busy || !location}
                  onPress={() =>
                    void action(async () => {
                      const invalid = privateDetailsError(details);
                      if (invalid) throw new ApiError(invalid);
                      if (!location) throw new ApiError("invalid_location");
                      setProfile(
                        await api<ProviderProfile>("/me", {
                          method: "PUT",
                          body: {
                            ...normalizePrivateDetails(details),
                            name,
                            area,
                            latitude: location.latitude,
                            longitude: location.longitude,
                          },
                        }),
                      );
                      setEditing(false);
                      setSaved(true);
                    })
                  }
                />
                <Button
                  label={t("cancel")}
                  disabled={busy}
                  variant="text"
                  onPress={() => setEditing(false)}
                />
              </View>
            </View>
          ) : (
            <View style={tw`gap-3`}>
              <Button
                label={t("editProfile")}
                disabled={busy}
                variant="secondary"
                onPress={() => {
                  setDetails(privateDetailsDraft(profile));
                  setName(profile.name);
                  setArea(profile.area);
                  setLocation(profile);
                  setEditing(true);
                  setSaved(false);
                }}
              />
              <Button
                label={busy ? t("loading") : t("addPhoto")}
                disabled={busy}
                variant="secondary"
                onPress={() => void action(choosePhoto)}
              />
              <Text style={tw`text-xs text-gray-500`}>{t("photoHint")}</Text>
              <Button
                label={t("yourBadges")}
                onPress={() => router.push("/badges")}
              />
              <Button
                label={t("hireSomeone")}
                variant="secondary"
                onPress={() => router.push("/hire")}
              />
              <Button
                label={t("signOut")}
                disabled={busy}
                variant="text"
                onPress={() =>
                  void action(async () => {
                    await signOut();
                    router.replace("/choose");
                  })
                }
              />
            </View>
          )}
        </View>
      )}
      <ProfileHighlights
        profile={profile}
        onUnlock={(badge) => router.push({ pathname: "/badge-intro", params: { badge } })}
      />
    </Screen>
  );
}
