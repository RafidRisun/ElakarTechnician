import {
  Button,
  Field,
  Header,
  HeadingText,
  Screen,
} from "@/components/app-ui";
import { errorCode, ErrorNotice, SessionGate } from "@/components/feedback";
import LocationPicker from "@/components/location-picker";
import { useApp } from "@/context/app-context";
import { useI18n } from "@/context/i18n-context";
import { badgeDetails, categories } from "@/data/app-data";
import { api, ApiError, photoUri, Point, ProviderProfile } from "@/lib/api";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";
import tw from "twrnc";

export default function ProfileScreen() {
  const { profile } = useApp();
  if (!profile) return <SessionGate />;
  return <ProfileContent key={profile.id} profile={profile} />;
}
function ProfileContent({ profile }: { profile: ProviderProfile }) {
  const { setProfile, signOut } = useApp();
  const { t, language, formatNumber } = useI18n();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(profile.name);
  const [area, setArea] = useState(profile.area);
  const [location, setLocation] = useState<Point | null>(profile);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const service = categories.find((c) => c.name === profile.service)!;
  const action = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      await work();
    } catch (e) {
      setError(errorCode(e));
    } finally {
      setBusy(false);
    }
  };
  const choosePhoto = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError("photo_permission");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      base64: true,
      quality: 0.75,
      allowsEditing: true,
      aspect: [1, 1],
    });
    if (result.canceled) return;
    const asset = result.assets[0];
    if (!asset.base64 || (asset.fileSize && asset.fileSize > 3 * 1024 * 1024))
      throw new ApiError("invalid_photo");
    setProfile(
      await api<ProviderProfile>("/me/photo", {
        method: "POST",
        body: { base64: asset.base64 },
      }),
    );
  };
  return (
    <Screen scroll keyboard>
      <Header title={t("providerAccount")} />
      <View style={tw`bg-gray-50 p-6 gap-3`}>
        {profile.photoUrl ? (
          <Image
            source={{ uri: photoUri(profile.photoUrl) }}
            style={tw`w-24 h-24 `}
            contentFit="cover"
            accessibilityLabel={profile.name}
          />
        ) : (
          <View style={tw`w-24 h-24 bg-blue-100 items-center justify-center`}>
            <Text style={tw`text-3xl text-blue-900`}>
              {profile.name.slice(0, 1)}
            </Text>
          </View>
        )}
        <HeadingText style={tw`text-2xl font-bold`}>{profile.name}</HeadingText>
        <Text style={tw`text-gray-600`}>
          {language === "bn" ? service.labelBn : service.name}
        </Text>
        <Text style={tw`text-gray-600`}>{profile.area}</Text>
        <Text selectable style={tw`text-gray-800`}>
          {profile.phone}
        </Text>
        <Text style={tw`text-teal-800`}>
          {t("badgeCount", { count: formatNumber(profile.badges.length) })}
        </Text>
        <View style={tw`flex-row flex-wrap gap-2`}>
          {profile.badges.map((badge) => (
            <Text key={badge} style={tw`bg-teal-100 text-teal-900 px-3 py-2 `}>
              ✓{" "}
              {language === "bn"
                ? badgeDetails[badge].labelBn
                : badgeDetails[badge].label}
            </Text>
          ))}
        </View>
      </View>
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
      <ErrorNotice code={error} />
      {saved && (
        <Text accessibilityRole="alert" style={tw`text-teal-800 mb-4`}>
          {t("profileSaved")}
        </Text>
      )}
      {editing ? (
        <View>
          <Field
            label={t("fullName")}
            value={name}
            onChangeText={setName}
            maxLength={100}
          />
          <Field
            label={t("approximateArea")}
            value={area}
            onChangeText={setArea}
            maxLength={160}
          />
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
                  if (!location) throw new ApiError("invalid_location");
                  setProfile(
                    await api<ProviderProfile>("/me", {
                      method: "PUT",
                      body: {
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
    </Screen>
  );
}
