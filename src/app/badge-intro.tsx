import {
  Stack,
  useIsFocused,
  useLocalSearchParams,
  useRouter,
} from "expo-router";
import tw from "twrnc";

import {
  Button,
  Screen,
  AppText as Text,
  TopNavigation,
} from "@/components/app-ui";
import {
  EmptyCourse,
  ErrorNotice,
  Loading,
  SessionGate,
} from "@/components/feedback";
import { ModuleProgress } from "@/components/module-progress";
import { useApp } from "@/context/app-context";
import { useI18n } from "@/context/i18n-context";
import { useApiResource } from "@/hooks/use-api-resource";
import { useCourse } from "@/hooks/use-course";
import { useModuleNavigation } from "@/hooks/use-module-navigation";
import { Attempt } from "@/lib/api";
import { courseProgress, moduleProgress } from "@/lib/course-progress";

export default function BadgeIntroScreen() {
  const { badge } = useLocalSearchParams<{ badge?: string }>();
  const { profile, refresh } = useApp();
  const { t, formatNumber } = useI18n();
  const router = useRouter();
  const focused = useIsFocused();
  const back = useModuleNavigation(badge, true);
  const { course, loading, error, reload } = useCourse(badge);
  const pending = useApiResource<Attempt[]>(
    focused && profile ? "/me/pending-badges" : null,
    profile?.id,
  );
  if (!profile) return <SessionGate />;
  const earned =
    (badge === "safety" || badge === "fundamental") &&
    profile.badges.includes(badge);
  const payment = pending.data?.find((attempt) => attempt.badge === badge);
  const progress = course && moduleProgress(course, earned || !!payment);
  const nextStep = course && courseProgress(course);
  const needsPayment = progress?.finished && !earned;
  const retry = () => {
    reload();
    pending.reload();
    void refresh();
  };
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
      ) : error === "content_not_ready" ? (
        <EmptyCourse />
      ) : error ? (
        <>
          <ErrorNotice code={error} />
          <Button label={t("retry")} onPress={reload} />
        </>
      ) : course && course.lessons.length ? (
        <>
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
                    ? t("moduleStartQuiz", { number: formatNumber(nextStep.quiz ? (course.quizzes ?? []).findIndex(quiz => quiz.id === nextStep.quiz?.id) + 1 : 1) })
                    : t("moduleStartLesson", { number: formatNumber((nextStep?.lessonIndex ?? 0) + 1) })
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
