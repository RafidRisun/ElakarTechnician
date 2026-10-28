/**
 * Loads an owned quiz attempt to show its result or explicit badge-payment
 * simulation. The server attempt supplies badge/eligibility; URL payment mode only selects UI.
 */
import { SessionGate } from "@/features/auth/session-gate";
import {
  Button,
  Header,
  Screen,
  AppText as Text,
  TopNavigation,
} from "@/components/app-ui";
import { errorCode } from "@/lib/http/api-error";
import { ErrorNotice, Loading } from "@/components/feedback";
import { useProviderSession } from "@/features/auth/provider-session";
import { useI18n } from "@/context/i18n-context";
import { useAttempt, useLearningActions } from "./use-learning-resources";
import { useModuleNavigation } from "./use-module-navigation";
import { Attempt } from "@/features/learning/learning-model";
import { Stack, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { View } from "react-native";
import tw from "twrnc";

export default function BadgeCompleteScreen() {
  const {
    attempt: attemptId,
    badge,
    payment,
  } = useLocalSearchParams<{
    attempt?: string;
    badge?: string;
    payment?: string;
  }>();
  const { profile } = useProviderSession();
  const { t } = useI18n();
  const {
    data: attempt,

    loading,
    error: loadError,
    reload,
  } = useAttempt(attemptId);
  // Prefer the owned attempt's badge to route text when reconstructing Back
  // for a direct-linked result. Invalid/missing badges fall back to the profile.
  const back = useModuleNavigation(attempt?.badge ?? badge);
  if (!profile) return <SessionGate />;
  const error = loadError || (!attemptId ? "not_found" : null);
  return (
    <Screen scroll>
      <Stack.Screen
        options={{ header: () => <TopNavigation onBack={back} /> }}
      />
      {loading ? (
        <Loading />
      ) : attempt ? (
        <>
          <ErrorNotice code={error} />
          <AttemptResult
            key={[profile.id, attemptId].join(":")}
            attempt={attempt}
            paymentMode={payment === "1"}
            onDone={back}
          />
        </>
      ) : (
        <>
          <Header title={t("quizScore")} />
          <ErrorNotice code={error} />
          <Button label={t("retry")} onPress={reload} />
        </>
      )}
    </Screen>
  );
}

function AttemptResult({
  attempt,
  paymentMode,
  onDone,
}: {
  attempt: Attempt;
  paymentMode: boolean;
  onDone: () => void;
}) {
  const { payDemo, isCurrentSession } = useLearningActions();
  const { t, formatNumber } = useI18n();
  const [busy, setBusy] = useState(false);
  const [actionError, setError] = useState<string | null>(null);
  // The controller is both a synchronous duplicate-submit lock and a cancellation
  // signal. Leaving focus aborts UI work; the server still owns award idempotency.
  const request = useRef<AbortController | null>(null);
  useFocusEffect(
    useCallback(
      () => () => {
        request.current?.abort();
        request.current = null;
        setBusy(false);
      },
      [],
    ),
  );
  // Missing eligibility keeps the legacy single-final-quiz behavior. Modular
  // intermediate passes explicitly return false and cannot open a payable simulation.
  const qualifies = attempt.qualifiesBadge ?? true;
  const pay = async () => {
    if (request.current || !attempt.passed || !qualifies || attempt.paid)
      return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError(null);
    try {
      await payDemo(attempt, controller.signal);
    } catch (e) {
      if (!controller.signal.aborted && isCurrentSession())
        setError(errorCode(e));
    } finally {
      if (!controller.signal.aborted) {
        request.current = null;
        setBusy(false);
      }
    }
  };
  return (
    <>
      <Header
        title={
          attempt.paid
            ? t("badgeAwarded")
            : attempt.passed
              ? paymentMode && qualifies
                ? t("modulePayment")
                : t("quizPass")
              : t("quizScore")
        }
      />
      <ErrorNotice code={actionError} />
      <View style={tw`gap-5`}>
        <Text style={tw`text-5xl font-bold text-center text-teal-800 my-5`}>
          {formatNumber(attempt.score)}/{formatNumber(attempt.total ?? 10)}
        </Text>
        {attempt.paid ? (
          <>
            <Text style={tw`text-gray-600 leading-7`}>
              {t("badgeAwardedDetail")}
            </Text>
            <Button label={t("moduleDone")} onPress={onDone} />
          </>
        ) : !attempt.passed ? (
          <>
            <Text style={tw`text-gray-600 leading-7`}>
              {t(attempt.quizId ? "groupFailedDetail" : "quizFailedDetail")}
            </Text>
            <Button label={t("reviewLessons")} onPress={onDone} />
          </>
        ) : !qualifies || !paymentMode ? (
          <>
            <Text style={tw`text-gray-600 leading-7`}>
              {t("groupPassedDetail")}
            </Text>
            <Button label={t("moduleDone")} onPress={onDone} />
          </>
        ) : (
          <>
            <View style={tw`bg-amber-50 p-5`}>
              <Text style={tw`text-amber-900 leading-7`}>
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
              onPress={onDone}
              disabled={busy}
            />
          </>
        )}
      </View>
    </>
  );
}
