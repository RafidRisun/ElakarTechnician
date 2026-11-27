/**
 * Shows an owned invoice or assessment result. The API selects manual or demo
 * payment mode and determines which badge the provider has qualified for.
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
import {
  Stack,
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
} from "expo-router";
import { InvoiceScreen } from "./invoice-screen";
import { useBadgeInvoices, useBadgePaymentMode } from "./use-badge-invoices";
import { useCallback, useRef, useState } from "react";
import { View } from "react-native";
import tw from "twrnc";

export default function BadgeCompleteScreen() {
  const { invoice } = useLocalSearchParams<{ invoice?: string }>();
  if (invoice) return <InvoiceScreen key={invoice} reference={invoice} />;
  return <AttemptScreen />;
}

function AttemptScreen() {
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
  const { payDemo, createInvoice, isCurrentSession } = useLearningActions();
  const router = useRouter();
  const mode = useBadgePaymentMode();
  const demo = mode.data === "demo" && !mode.error;
  const paid = demo && attempt.paid;
  const qualifies = attempt.qualifiesBadge ?? true;
  const manual = mode.data === "manual" && !mode.error;
  const invoices = useBadgeInvoices(manual && attempt.passed && qualifies);
  const issued = invoices.data?.find((item) => item.badge === attempt.badge);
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
  const pay = async () => {
    if (
      request.current ||
      !attempt.passed ||
      !qualifies ||
      paid ||
      mode.error ||
      !mode.data
    )
      return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError(null);
    try {
      if (demo) {
        await payDemo(attempt, controller.signal);
      } else {
        const invoice = await createInvoice(attempt, controller.signal);
        if (invoice && !controller.signal.aborted && isCurrentSession())
          router.replace({
            pathname: "/badge-complete",
            params: { invoice: invoice.reference },
          });
      }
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
          paid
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
        {paid ? (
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
        ) : !qualifies || (!paymentMode && !manual) ? (
          <>
            <Text style={tw`text-gray-600 leading-7`}>
              {t("groupPassedDetail")}
            </Text>
            <Button label={t("moduleDone")} onPress={onDone} />
          </>
        ) : mode.error ? (
          <>
            <ErrorNotice code={errorCode(mode.error)} />
            <Button label={t("retry")} onPress={() => void mode.refetch()} />
          </>
        ) : manual && invoices.error ? (
          <>
            <ErrorNotice code={errorCode(invoices.error)} />
            <Button
              label={t("retry")}
              onPress={() => void invoices.refetch()}
            />
          </>
        ) : !mode.data || (manual && invoices.isPending) ? (
          <Loading />
        ) : manual && issued ? (
          <Button
            label={t("invoiceView")}
            onPress={() =>
              router.replace({
                pathname: "/badge-complete",
                params: { invoice: issued.reference },
              })
            }
          />
        ) : (
          <>
            <View style={tw`bg-amber-50 p-5`}>
              <Text style={tw`text-amber-900 leading-7`}>
                {t(demo ? "demoPaymentNotice" : "invoicePayHelp")}
              </Text>
            </View>
            <Button
              label={
                busy ? t("loading") : t(demo ? "demoUnlock" : "invoicePay")
              }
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
