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
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { View } from "react-native";
import tw from "twrnc";

export default function BadgeCompleteScreen() {
  const { attempt: attemptId } = useLocalSearchParams<{ attempt?: string }>();
  const { profile } = useApp();
  const { t } = useI18n();
  const {
    data: attempt,

    loading,
    error: loadError,
    reload,
  } = useApiResource<Attempt>(
    profile && attemptId ? "/attempts/" + encodeURIComponent(attemptId) : null,
    profile?.id,
  );
  useFocusEffect(useCallback(() => { reload(); }, [reload]));
  if (!profile) return <SessionGate />;
  const error = loadError || (!attemptId ? "not_found" : null);
  return <Screen scroll>
    {loading ? <Loading /> : attempt ? <AttemptResult key={profile.id + ":" + attemptId} initialAttempt={attempt} /> : <><Header title={t("quizScore")} /><ErrorNotice code={error} /><Button label={t("retry")} onPress={reload} /></>}
  </Screen>;
}

function AttemptResult({ initialAttempt }: { initialAttempt: Attempt }) {
  const { setProfile } = useApp();
  const { t, formatNumber } = useI18n();
  const router = useRouter();
  const [attempt, setAttempt] = useState(initialAttempt);
  const [busy, setBusy] = useState(false);
  const [actionError, setError] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null);
  useFocusEffect(useCallback(() => () => { request.current?.abort(); request.current = null; setBusy(false); }, []));
  const qualifies = attempt.qualifiesBadge ?? true;
  const pay = async () => {
    if (request.current || !attempt.passed || !qualifies || attempt.paid) return;
    const controller = new AbortController(); request.current = controller;
    setBusy(true); setError(null);
    try {
      const profile = await api<ProviderProfile>("/attempts/" + attempt.id + "/pay-demo", { method: "POST", body: { confirmSimulation: true }, signal: controller.signal });
      if (!controller.signal.aborted) { setProfile(profile); setAttempt({ ...attempt, paid: true }); }
    } catch (e) {
      if (!controller.signal.aborted) setError(errorCode(e));
    } finally {
      if (!controller.signal.aborted) { request.current = null; setBusy(false); }
    }
  };
  return <>
    <Header title={attempt.paid ? t("badgeAwarded") : attempt.passed ? t("quizPass") : t("quizScore")} />
    <ErrorNotice code={actionError} />
    <View style={tw`gap-5`}>
      <Text style={tw`text-5xl font-bold text-center text-teal-800 my-5`}>{formatNumber(attempt.score)}/{formatNumber(attempt.total ?? 10)}</Text>
      {attempt.paid ? <>
        <Text style={tw`text-gray-600 leading-7`}>{t("badgeAwardedDetail")}</Text>
        <Button label={t("returnProfile")} onPress={() => router.replace("/profile")} />
      </> : !attempt.passed ? <>
        <Text style={tw`text-gray-600 leading-7`}>{t(attempt.quizId ? "groupFailedDetail" : "quizFailedDetail")}</Text>
        <Button label={t("reviewLessons")} onPress={() => router.replace({ pathname: "/lessons", params: { badge: attempt.badge } })} />
      </> : !qualifies ? <>
        <Text style={tw`text-gray-600 leading-7`}>{t("groupPassedDetail")}</Text>
        <Button label={t("continueLearning")} onPress={() => router.replace({ pathname: "/lessons", params: { badge: attempt.badge } })} />
      </> : <>
        <View style={tw`bg-amber-50 p-5`}><Text style={tw`text-amber-900 leading-7`}>{t("demoPaymentNotice")}</Text></View>
        <Button label={busy ? t("loading") : t("demoUnlock")} onPress={() => void pay()} disabled={busy} />
        <Button label={t("maybeLater")} variant="secondary" onPress={() => router.replace("/profile")} disabled={busy} />
      </>}
    </View>
  </>;
}
