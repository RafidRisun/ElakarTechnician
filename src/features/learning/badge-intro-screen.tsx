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
import { useCourse } from "./use-course";
import { useModuleNavigation } from "./use-module-navigation";
import { courseProgress, moduleProgress } from "./course-progress";

export default function BadgeIntroScreen() {
  const { badge } = useLocalSearchParams<{ badge?: string }>();
  const { profile, refresh } = useProviderSession();
  const { t, formatNumber } = useI18n();
  const router = useRouter();
  const back = useModuleNavigation(badge, true);
  const { course, loading, error, reload } = useCourse(badge);
  const pending = usePendingBadges();
  if (!profile) return <SessionGate />;
  const earned =
    (badge === "safety" || badge === "fundamental") &&
    profile.badges.includes(badge);
  // Only an API-returned pending attempt enables award recovery. A displayed
  // 100% alone is not proof that a payable attempt is available.
  const payment = pending.data?.find((attempt) => attempt.badge === badge);
  const progress = course && moduleProgress(course, earned || !!payment);
  const nextStep = course && courseProgress(course);
  const needsPayment = progress?.finished && !earned;
  const retry = () => {
    reload();
    pending.reload();
    void refresh();
  };
  // Use the same courseProgress boundary as lessons and quiz submission so the
  // button label and destination agree about the next required lesson or group.
  const proceed = () => {
    if (!course || !progress) return;
    if (progress.finished) {
      if (earned) back();
      else if (payment)
        router.push({
          pathname: "/badge-complete",
          params: { attempt: payment.id, badge, payment: "1" },
        });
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
          {needsPayment &&
            (pending.error || (!pending.loading && !payment)) && (
              <>
                {pending.error ? (
                  <ErrorNotice code={pending.error} />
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
            legacyQuizPassed={earned || !!payment}
            label={
              needsPayment && pending.loading
                ? t("loading")
                : progress?.finished
                  ? t(earned ? "moduleDone" : "modulePayment")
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
            disabled={!!needsPayment && (pending.loading || !payment)}
            onContinue={proceed}
          />
        </>
      ) : course ? (
        <EmptyCourse />
      ) : null}
    </Screen>
  );
}
