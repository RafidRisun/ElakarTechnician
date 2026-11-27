/**
 * Registration/sign-in entry: signup validates and advances the shared draft,
 * while sign-in establishes the provider session through ProviderSessionProvider.
 */
import {
  Button,
  colors,
  Field,
  Header,
  Screen,
  AppText as Text,
} from "@/components/app-ui";
import { errorCode } from "@/lib/http/api-error";
import { ErrorNotice } from "@/components/feedback";
import { SignupGuard, SignupProgress } from "@/features/auth/signup-step";
import { useProviderSession } from "@/features/auth/provider-session";
import { useI18n } from "@/context/i18n-context";
import { credentialsError, useSignup } from "@/features/auth/signup-flow";
import { mobileNumber } from "@/features/auth/phone-verification";
import { useVerificationMode } from "@/features/auth/use-phone-verification";
import { useLocalSearchParams, usePreventRemove, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { Pressable, View } from "react-native";
import tw from "twrnc";

export default function AuthScreen() {
  return (
    <SignupGuard step={0}>
      <Credentials />
    </SignupGuard>
  );
}
function Credentials() {
  const router = useRouter();
  const { signIn } = useProviderSession();
  const { t } = useI18n();
  const { draft, update, reset, signinNotice, setSigninNotice } = useSignup();
  const params = useLocalSearchParams<{ mode?: string }>();
  const mode = params.mode === "signin" ? "signin" : "signup";
  const verification = useVerificationMode(mode === "signin");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Sign-in has a screen-level write lock/removal guard; signup has no write
  // here and leaves the final registration lock to the stack-owned flow.
  const submitting = useRef(false);
  usePreventRemove(busy, () => {});
  const submit = async () => {
    if (submitting.current) return;
    setError(null);
    if (mode === "signup") {
      const invalid = credentialsError(draft);
      if (invalid) {
        setError(invalid);
        return;
      }
      router.push("/auth/details");
      return;
    }
    submitting.current = true;
    setBusy(true);
    try {
      await signIn(
        mobileNumber(draft.phone) ?? draft.phone.trim(),
        draft.password,
      );
      reset();
      // The guard navigates to profile after the session is established.
    } catch (e) {
      setError(errorCode(e));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };
  return (
    <Screen scroll keyboard>
      {mode === "signup" && <SignupProgress step={1} />}
      <Header
        title={t(mode === "signup" ? "signupTitle" : "signinTitle")}
        subtitle={t(mode === "signup" ? "signupSubtitle" : "signinSubtitle")}
      />
      {mode === "signin" && signinNotice && (
        <Text
          accessibilityRole="alert"
          style={tw`text-base text-gray-800 leading-6 bg-gray-100 p-4 mb-4`}
        >
          {t(signinNotice)}
        </Text>
      )}
      <View style={tw`flex-row bg-gray-100 p-1 mb-7`}>
        {(["signup", "signin"] as const).map((item) => (
          <Pressable
            key={item}
            accessibilityRole="tab"
            accessibilityState={{ selected: mode === item, disabled: busy }}
            disabled={busy}
            onPress={() => {
              router.setParams({
                mode: item === "signin" ? "signin" : undefined,
              });
              setSigninNotice(null);
              setError(null);
              update({ password: "", confirmPassword: "" });
            }}
            style={[
              tw`flex-1 py-3 items-center`,
              mode === item && { backgroundColor: colors.urmi },
            ]}
          >
            <Text
              style={[
                tw`font-semibold text-gray-800`,
                mode === item && tw`text-white`,
              ]}
            >
              {t(item)}
            </Text>
          </Pressable>
        ))}
      </View>
      {mode === "signup" && (
        <Field
          label={t("fullName")}
          icon="name"
          value={draft.name}
          onChangeText={(name) => update({ name })}
          maxLength={100}
          autoCapitalize="words"
          editable={!busy}
        />
      )}
      <Field
        label={t("phoneNumber")}
        icon="phone"
        placeholder="01XXXXXXXXX"
        value={draft.phone}
        onChangeText={(phone) => update({ phone })}
        keyboardType="phone-pad"
        maxLength={24}
        autoComplete="tel"
        editable={!busy}
      />
      <Field
        label={t("password")}
        icon="password"
        placeholder={t("passwordHint")}
        value={draft.password}
        onChangeText={(password) => update({ password })}
        secureTextEntry
        maxLength={128}
        autoCapitalize="none"
        autoComplete={mode === "signup" ? "new-password" : "current-password"}
        editable={!busy}
      />
      {mode === "signup" && (
        <Field
          label={t("confirmPassword")}
          icon="confirmPassword"
          value={draft.confirmPassword}
          onChangeText={(confirmPassword) => update({ confirmPassword })}
          secureTextEntry
          maxLength={128}
          autoCapitalize="none"
          autoComplete="new-password"
          editable={!busy}
          onSubmitEditing={() => void submit()}
        />
      )}
      <ErrorNotice code={error} />
      <Button
        label={
          busy
            ? t("loading")
            : t(mode === "signup" ? "signupContinue" : "signin")
        }
        onPress={() => void submit()}
        disabled={busy}
      />
      {mode === "signup" ? (
        <Text style={tw`text-sm text-gray-600 leading-6 mt-4`}>
          {t("permanentPhone")}
        </Text>
      ) : verification.isPending ? null : verification.data === "demo" &&
        !verification.error ? (
        <Text style={tw`text-sm text-gray-600 leading-6 mt-4`}>
          {t("recoveryDemo")}
        </Text>
      ) : (
        <Button
          label={t("forgotPassword")}
          variant="text"
          disabled={busy}
          onPress={() => {
            setSigninNotice(null);
            update({ password: "", confirmPassword: "" });
            router.push("/auth/password-reset");
          }}
        />
      )}
    </Screen>
  );
}
