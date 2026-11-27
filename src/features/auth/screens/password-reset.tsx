import { usePreventRemove, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import tw from "twrnc";
import { AppText, Button, Field, Header, Screen } from "@/components/app-ui";
import { ErrorNotice, Loading } from "@/components/feedback";
import { useI18n } from "@/context/i18n-context";
import { ApiError, errorCode } from "@/lib/http/api-error";
import { confirmPasswordReset, sendPasswordResetCode } from "../auth-api";
import {
  authWriteUncertain,
  mobileNumber,
  smsProof,
} from "../phone-verification";
import { passwordError, SigninNotice, useSignup } from "../signup-flow";
import { SignupGuard } from "../signup-step";
import { SmsCodeFields } from "../sms-code-fields";
import {
  useSmsChallenge,
  useVerificationMode,
} from "../use-phone-verification";

export default function PasswordResetScreen() {
  return (
    <SignupGuard step={0}>
      <PasswordResetForm />
    </SignupGuard>
  );
}

function PasswordResetForm() {
  const { t } = useI18n();
  const router = useRouter();
  const { draft, update, setSigninNotice } = useSignup();
  const [phone, setPhone] = useState(draft.phone);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [finished, setFinished] = useState(false);
  const submitting = useRef(false);
  const mounted = useRef(true);
  const config = useVerificationMode(true);
  const sms = useSmsChallenge();
  usePreventRemove(busy, () => {});
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (finished && !busy)
      router.dismissTo({ pathname: "/auth", params: { mode: "signin" } });
  }, [finished, busy, router]);

  const changePhone = (value: string) => {
    if (submitting.current) return;
    if (mobileNumber(phone) !== mobileNumber(value)) {
      sms.clear();
      setPassword("");
      setConfirmation("");
    }
    setError(null);
    setPhone(value);
  };
  const finish = (number: string, notice: SigninNotice) => {
    if (!mounted.current) return;
    sms.clear();
    setPassword("");
    setConfirmation("");
    update({ phone: number, password: "", confirmPassword: "" });
    setSigninNotice(notice);
    setFinished(true);
  };
  const submit = async (action: "send" | "confirm") => {
    if (submitting.current || finished || config.error || config.data !== "sms")
      return;
    const number = mobileNumber(phone);
    if (!number) {
      setError("invalid_phone");
      return;
    }
    submitting.current = true;
    setBusy(true);
    setError(null);
    try {
      if (action === "send") {
        await sms.send(() => sendPasswordResetCode(number));
        return;
      }
      const proof = smsProof(sms.challenge, sms.code);
      const invalid = passwordError(password, confirmation);
      if (invalid) throw new ApiError(invalid);
      await confirmPasswordReset({
        phone: number,
        ...proof,
        newPassword: password,
      });
      finish(number, "passwordResetComplete");
    } catch (e) {
      const reason = errorCode(e);
      if (action === "confirm" && authWriteUncertain(e)) {
        // The server may already have committed the password change. Let the
        // provider check by signing in explicitly, without replaying either write.
        finish(number, "passwordResetUncertain");
      } else {
        sms.handleProofError(reason);
        setError(reason);
      }
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };

  return (
    <Screen scroll keyboard>
      <Header title={t("resetPassword")} subtitle={t("resetPhoneHelp")} />
      {config.error ? (
        <>
          <ErrorNotice code={errorCode(config.error)} />
          <Button
            label={t("retry")}
            variant="secondary"
            onPress={() => void config.refetch()}
          />
        </>
      ) : config.data === "demo" ? (
        <AppText style={tw`text-base leading-6`}>{t("recoveryDemo")}</AppText>
      ) : config.data === "sms" && !finished ? (
        <View style={tw`gap-3`}>
          <Field
            label={t("registeredPhone")}
            icon="phone"
            placeholder="01XXXXXXXXX"
            value={phone}
            onChangeText={changePhone}
            keyboardType="phone-pad"
            autoComplete="tel"
            maxLength={24}
            editable={!busy}
          />
          <SmsCodeFields
            phone={phone}
            sms={sms}
            busy={busy}
            passwordReset
            onSend={() => void submit("send")}
          />
          {sms.challenge && !sms.expired && (
            <>
              <Field
                label={t("newPassword")}
                icon="password"
                placeholder={t("passwordHint")}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoCapitalize="none"
                autoComplete="new-password"
                maxLength={128}
                editable={!busy}
              />
              <Field
                label={t("confirmPassword")}
                icon="confirmPassword"
                value={confirmation}
                onChangeText={setConfirmation}
                secureTextEntry
                autoCapitalize="none"
                autoComplete="new-password"
                maxLength={128}
                editable={!busy}
                onSubmitEditing={() => void submit("confirm")}
              />
            </>
          )}
          <ErrorNotice code={error} />
          {sms.challenge && !sms.expired && (
            <Button
              label={t("resetPassword")}
              disabled={busy || !sms.ready}
              onPress={() => void submit("confirm")}
            />
          )}
        </View>
      ) : (
        <Loading />
      )}
    </Screen>
  );
}
