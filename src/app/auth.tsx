import { Button, ChoiceChip, Field, Header, Screen } from "@/components/app-ui";
import { errorCode, ErrorNotice } from "@/components/feedback";
import LocationPicker from "@/components/location-picker";
import { useApp } from "@/context/app-context";
import { useI18n } from "@/context/i18n-context";
import { categories, ServiceCategory } from "@/data/app-data";
import { Point } from "@/lib/api";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import tw from "twrnc";

export default function AuthScreen() {
  const router = useRouter();
  const { register, signIn } = useApp();
  const { language, t } = useI18n();
  const [mode, setMode] = useState<"signup" | "signin">("signup");
  const [name, setName] = useState("");
  const [area, setArea] = useState("");
  const [phone, setPhone] = useState("");
  const [service, setService] = useState<ServiceCategory | null>(null);
  const [password, setPassword] = useState("");
  const [location, setLocation] = useState<Point | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setError(null);
    if (mode === "signup" && !service) {
      setError("invalid_service");
      return;
    }
    if (mode === "signup" && !location) {
      setError("invalid_location");
      return;
    }
    setBusy(true);
    try {
      if (mode === "signin") await signIn(phone.trim(), password);
      else
        await register({
          name: name.trim(),
          area: area.trim(),
          phone: phone.trim(),
          password,
          service: service!,
          latitude: location!.latitude,
          longitude: location!.longitude,
        });
      setPassword("");
      router.replace("/profile");
    } catch (e) {
      setError(errorCode(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen scroll keyboard>
      <Header
        title={mode === "signup" ? t("signupTitle") : t("signinTitle")}
        subtitle={mode === "signup" ? t("signupSubtitle") : t("signinSubtitle")}
      />
      <View style={tw`flex-row bg-gray-100 p-1 mb-7`}>
        {(["signup", "signin"] as const).map((item) => (
          <Pressable
            key={item}
            accessibilityRole="tab"
            accessibilityState={{ selected: mode === item }}
            disabled={busy}
            onPress={() => {
              setMode(item);
              setError(null);
            }}
            style={[
              tw`flex-1 py-3 items-center`,
              mode === item && tw`bg-white`,
            ]}
          >
            <Text style={tw`font-semibold text-gray-800`}>{t(item)}</Text>
          </Pressable>
        ))}
      </View>
      {mode === "signup" && (
        <Field
          label={t("fullName")}
          value={name}
          onChangeText={setName}
          maxLength={100}
          autoCapitalize="words"
        />
      )}
      <Field
        label={t("phoneNumber")}
        placeholder="01XXXXXXXXX"
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
        maxLength={16}
        autoComplete="tel"
      />
      <Field
        label={t("password")}
        placeholder={t("passwordHint")}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        maxLength={128}
        autoCapitalize="none"
        autoComplete={mode === "signup" ? "new-password" : "current-password"}
      />
      {mode === "signup" && (
        <>
          <Text style={tw`text-sm font-medium text-gray-700 mb-2`}>
            {t("yourService")}
          </Text>
          <View style={tw`flex-row flex-wrap mb-3`}>
            {categories.map((category) => (
              <ChoiceChip
                key={category.name}
                label={language === "bn" ? category.labelBn : category.name}
                selected={service === category.name}
                onPress={() => setService(category.name)}
              />
            ))}
          </View>
          <Field
            label={t("approximateArea")}
            placeholder={t("areaHint")}
            value={area}
            onChangeText={setArea}
            maxLength={160}
          />
          <Text style={tw`text-sm text-gray-500 leading-6`}>
            {t("publicLocationNote")}
          </Text>
          <LocationPicker value={location} onChange={setLocation} />
        </>
      )}
      <ErrorNotice code={error} />
      <Button
        label={
          busy
            ? t("loading")
            : mode === "signup"
              ? t("createProfile")
              : t("signin")
        }
        onPress={() => void submit()}
        disabled={busy}
      />
      <Text style={tw`text-xs text-gray-500 leading-5 mt-4`}>
        {t("accountNotice")}
      </Text>
      <Text style={tw`text-xs text-gray-500 leading-5 mt-3`}>
        {t("recoveryExcluded")}
      </Text>
    </Screen>
  );
}
