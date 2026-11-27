/**
 * Module hub combining current course progress, earned badges and pending award
 * attempts. Its next action follows required lesson/quiz order or resumes the simulation.
 */
import { SessionGate } from "@/features/auth/session-gate";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import tw from "twrnc";

import {
  Button,
  Screen,
  AppText as Text,
  TopNavigation,
} from "@/components/app-ui";
import { EmptyCourse, ErrorNotice, Loading } from "@/components/feedback";
import { ModuleProgress } from "./module-progress";
import { useProviderSession } from "@/features/auth/provider-session";
import { useI18n } from "@/context/i18n-context";
import { usePendingBadges } from "./use-learning-resources";
import { useBadgeInvoices, useBadgePaymentMode } from "./use-badge-invoices";
import { errorCode } from "@/lib/http/api-error";
import { useCourse } from "./use-course";
import { useModuleNavigation } from "./use-module-navigation";
import { courseProgress, moduleProgress } from "./course-progress";

export default function BadgeIntroScreen() {
  const { badge } = useLocalSearchParams<{ badge?: string }>();
  const { profile, refresh } = useProviderSession();
  const { t, formatNumber } = useI18n();
  const router = useRouter();
  const back = useModuleNavigation(badge, true);
  const { course, loading, progressUnconfirmed, error, reload } =
    useCourse(badge);
  const pending = usePendingBadges();
  const mode = useBadgePaymentMode();
  const manual = mode.data === "manual" && !mode.error;
  const invoices = useBadgeInvoices(manual);
  const invoice = manual
    ? invoices.data?.find((item) => item.badge === badge)
    : undefined;
  if (!profile) return <SessionGate />;
  const earned =
    (badge === "safety" || badge === "fundamental") &&
    profile.badges.includes(badge);
  // Only an API-returned pending attempt enables award recovery. A displayed
  // 100% alone is not proof that a payable attempt is available.
  const payment = pending.data?.find((attempt) => attempt.badge === badge);
  const qualified = !!payment || !!invoice;
  const progress = course && moduleProgress(course, earned || qualified);
  const nextStep = course && courseProgress(course);
  const needsPayment = progress?.finished && !earned;
  const loadingPayment =
    pending.loading || mode.isPending || (manual && invoices.isPending);
  const paymentError =
    pending.error ||
    (mode.error && errorCode(mode.error)) ||
    (manual && invoices.error && errorCode(invoices.error));
  const retry = () => {
    reload();
    pending.reload();
    void mode.refetch();
    if (manual) void invoices.refetch();
    void refresh();
  };
  const openPayment = () => {
    if (invoice)
      router.push({
        pathname: "/badge-complete",
        params: { invoice: invoice.reference },
      });
    else if (payment)
      router.push({
        pathname: "/badge-complete",
        params: { attempt: payment.id, badge, payment: "1" },
      });
  };
  // Use the same courseProgress boundary as lessons and quiz submission so the
  // button label and destination agree about the next required lesson or group.
  const proceed = () => {
    if (!course || !progress || progressUnconfirmed) return;
    if (progress.finished) {
      if (earned) back();
      else openPayment();
      return;
    }
    router.push({
      pathname: nextStep?.quizDue ? "/quiz" : "/lessons",
      params: { badge },
    });
  };
  return (
    <Screen scroll contentStyle={[tw`pb-5`, { maxWidth: 404 }]}>
      <Stack.Screen
        options={{ header: () => <TopNavigation onBack={back} /> }}
      />
      {manual && qualified && !needsPayment && (
        <Button
          label={t(invoice ? "invoiceView" : "resumePayment")}
          variant="secondary"
          onPress={openPayment}
        />
      )}
      {loading ? (
        <Loading />
      ) : error === "content_not_ready" && !course ? (
        <EmptyCourse />
      ) : error && !course ? (
        <>
          <ErrorNotice code={error} />
          <Button label={t("retry")} onPress={reload} />
        </>
      ) : course && course.lessons.length ? (
        <>
          <ErrorNotice code={error} />
          {error && progressUnconfirmed && (
            <Button label={t("retry")} onPress={reload} variant="secondary" />
          )}
          {needsPayment &&
            (paymentError || (!loadingPayment && !qualified)) && (
              <>
                {paymentError ? (
                  <ErrorNotice code={paymentError} />
                ) : (
                  <Text style={tw`text-gray-600 my-3`}>
                    {t("moduleAwardUnavailable")}
                  </Text>
                )}
                <Button
                  label={t("retry")}
                  onPress={retry}
                  variant="secondary"
                />
              </>
            )}
          <ModuleProgress
            course={course}
            earned={earned}
            legacyQuizPassed={earned || qualified}
            label={
              needsPayment && loadingPayment
                ? t("loading")
                : progress?.finished
                  ? t(
                      earned
                        ? "moduleDone"
                        : invoice
                          ? "invoiceView"
                          : "modulePayment",
                    )
                  : nextStep?.quizDue
                    ? t("moduleStartQuiz", {
                        number: formatNumber(
                          nextStep.quiz
                            ? (course.quizzes ?? []).findIndex(
                                (quiz) => quiz.id === nextStep.quiz?.id,
                              ) + 1
                            : 1,
                        ),
                      })
                    : t("moduleStartLesson", {
                        number: formatNumber((nextStep?.lessonIndex ?? 0) + 1),
                      })
            }
            disabled={
              progressUnconfirmed ||
              (!!needsPayment && (loadingPayment || !qualified))
            }
            onContinue={proceed}
          />
          {course.id === "common-safety" && (
            <Button
              label={t("pilotOpen")}
              variant="secondary"
              onPress={() =>
                router.push({
                  pathname: "/quiz",
                  params: { badge: "safety", pilot: "1" },
                })
              }
            />
          )}
        </>
      ) : course ? (
        <EmptyCourse />
      ) : null}
    </Screen>
  );
}
