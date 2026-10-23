import { AppText as Text, Button, Header, Screen } from "@/components/app-ui";
import {
  errorCode,
  ErrorNotice,
  Loading,
  SessionGate,
} from "@/components/feedback";
import { useApp } from "@/context/app-context";
import { useI18n } from "@/context/i18n-context";
import { useApiResource } from "@/hooks/use-api-resource";
import { api, Attempt, ProviderProfile } from "@/lib/api";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import tw from "twrnc";

export default function BadgeCompleteScreen() {
  const { attempt: attemptId } = useLocalSearchParams<{ attempt?: string }>();
  const { profile, setProfile } = useApp();
  const { t, formatNumber } = useI18n();
  const router = useRouter();
  const {
    data: attempt,
    setData: setAttempt,
    loading,
    error: loadError,
    reload,
  } = useApiResource<Attempt>(
    profile && attemptId ? "/attempts/" + encodeURIComponent(attemptId) : null,
    profile?.id,
  );
  const [busy, setBusy] = useState(false);
  const [actionError, setError] = useState<string | null>(null);
  const error = actionError || loadError || (!attemptId ? "not_found" : null);
  if (!profile) return <SessionGate />;
  const pay = async () => {
    if (!attempt) return;
    setBusy(true);
    setError(null);
    try {
      setProfile(
        await api<ProviderProfile>("/attempts/" + attempt.id + "/pay-demo", {
          method: "POST",
          body: { confirmSimulation: true },
        }),
      );
      setAttempt({ ...attempt, paid: true });
    } catch (e) {
      setError(errorCode(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen scroll>
      <Header
        title={
          attempt?.paid
            ? t("badgeAwarded")
            : attempt?.passed
              ? t("quizPass")
              : t("quizScore")
        }
      />
      {loading ? (
        <Loading />
      ) : (
        <>
          <ErrorNotice code={error} />
          {!attempt && error && <Button label={t("retry")} onPress={reload} />}
          {attempt && (
            <View style={tw`gap-5`}>
              <Text
                style={tw`text-5xl font-bold text-center text-teal-800 my-5`}
              >
                {formatNumber(attempt.score)}/{formatNumber(10)}
              </Text>
              {attempt.paid ? (
                <>
                  <Text style={tw`text-gray-600 leading-6`}>
                    {t("badgeAwardedDetail")}
                  </Text>
                  <Button
                    label={t("returnProfile")}
                    onPress={() => router.replace("/profile")}
                  />
                </>
              ) : !attempt.passed ? (
                <>
                  <Text style={tw`text-gray-600 leading-6`}>
                    {t("quizFailedDetail")}
                  </Text>
                  <Button
                    label={t("reviewLessons")}
                    onPress={() =>
                      router.replace({
                        pathname: "/lessons",
                        params: { badge: attempt.badge },
                      })
                    }
                  />
                </>
              ) : (
                <>
                  <View style={tw`bg-amber-50 p-5`}>
                    <Text style={tw`text-amber-900 leading-6`}>
                      {t("demoPaymentNotice")}
                    </Text>
                  </View>
                  <Button
                    label={busy ? t("loading") : t("demoUnlock")}
                    onPress={() => void pay()}
                    disabled={busy}
                  />
                  <Button
                    label={t("maybeLater")}
                    variant="secondary"
                    onPress={() => router.replace("/badges")}
                    disabled={busy}
                  />
                </>
              )}
            </View>
          )}
        </>
      )}
    </Screen>
  );
}
