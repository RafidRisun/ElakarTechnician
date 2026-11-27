/**
 * Protected assessment UI: choices/question position are local, while course
 * prerequisites and server-scored attempts come from learning hooks and the API.
 */
import { SessionGate } from "@/features/auth/session-gate";
import {
  Button,
  ChoiceChip,
  Header,
  HeadingText,
  ProgressBar,
  Screen,
  AppText as Text,
  TopNavigation,
} from "@/components/app-ui";
import { errorCode } from "@/lib/http/api-error";
import { EmptyCourse, ErrorNotice, Loading } from "@/components/feedback";
import { useProviderSession } from "@/features/auth/provider-session";
import { useI18n } from "@/context/i18n-context";
import { useCourse } from "./use-course";
import { useModuleNavigation } from "./use-module-navigation";
import { isModularCourse, type Course, type QuizDraw } from "./learning-model";
import { useQuery } from "@tanstack/react-query";
import { learningKeys } from "./learning-cache";
import { startQuizDraw } from "./learning-api";
import { useLearningActions } from "./use-learning-resources";
import { courseProgress } from "./course-progress";
import {
  Stack,
  useFocusEffect,
  useIsFocused,
  useLocalSearchParams,
  useRouter,
} from "expo-router";
import { useCallback, useRef, useState } from "react";
import { View } from "react-native";
import tw from "twrnc";

export default function QuizScreen() {
  const { badge } = useLocalSearchParams<{ badge?: string }>();
  const { profile } = useProviderSession();
  const { t } = useI18n();
  const { course, loading, error, reload } = useCourse(badge);
  const progress = course && courseProgress(course);
  const back = useModuleNavigation(badge);
  if (!profile) return <SessionGate />;
  return (
    <Screen scroll>
      <Stack.Screen
        options={{ header: () => <TopNavigation onBack={back} /> }}
      />
      <Header title={t("quickQuiz")} subtitle={t("chooseBest")} />
      {loading ? (
        <Loading />
      ) : error === "content_not_ready" && !course ? (
        <EmptyCourse />
      ) : error && !course ? (
        <>
          <ErrorNotice code={error} />
          <Button label={t("retry")} onPress={reload} />
        </>
      ) : (
        course && (
          <>
            <ErrorNotice code={error} />
            {progress?.quizDue && progress.quiz?.attemptSize ? (
              <BankAssessment
                key={[profile.id, course.revision, progress.quiz.id].join(":")}
                quizId={progress.quiz.id}
                course={course}
                reload={reload}
              />
            ) : (
              <CourseAssessment
                key={[
                  profile.id,
                  badge,
                  course.id,
                  course.revision,
                  courseProgress(course).quiz?.id,
                ].join(":")}
                course={course}
                reload={reload}
              />
            )}
          </>
        )
      )}
    </Screen>
  );
}

function BankAssessment({
  course,
  quizId,
  reload,
}: {
  course: Course;
  quizId: string;
  reload: () => void;
}) {
  const { t } = useI18n();
  const { profile, generation } = useProviderSession();
  const focused = useIsFocused();
  const query = useQuery({
    queryKey: [
      ...learningKeys({ providerId: profile!.id, generation }).course(
        course.badge,
      ),
      course.revision,
      quizId,
      "draw",
    ],
    enabled: focused,
    queryFn: ({ signal }) => startQuizDraw(course, quizId, signal),
    gcTime: 0,
    staleTime: 0,
  });
  if (query.error) {
    const code = errorCode(query.error);
    const reloadCourse =
      code === "content_changed" || code === "review_lessons";
    return (
      <>
        <ErrorNotice code={code} />
        <Button
          label={t(reloadCourse ? "reloadCourse" : "retry")}
          onPress={reloadCourse ? reload : () => void query.refetch()}
        />
      </>
    );
  }
  // A previous mount may have finished this group. Confirm the current draw
  // before offering answers from a cached entry.
  if (!query.data || !query.isFetchedAfterMount) return <Loading />;
  return (
    <CourseAssessment
      key={query.data.id}
      course={course}
      reload={reload}
      draw={query.data}
    />
  );
}

function CourseAssessment({
  course,
  reload,
  draw,
}: {
  course: Course;
  reload: () => void;
  draw?: QuizDraw;
}) {
  const { t, language, formatNumber } = useI18n();
  const router = useRouter();
  const { submitQuizGroup, isCurrentSession } = useLearningActions();
  const { quiz, finished, quizDue } = courseProgress(course);
  const questions = isModularCourse(course)
    ? (draw?.questions ?? quiz?.questions ?? [])
    : course.questions;
  const [index, setIndex] = useState(0);
  // Use option indexes rather than translated text, so changing interface
  // language keeps the same selections. The keyed parent resets these for another revision/group.
  const [answers, setAnswers] = useState<number[]>(() =>
    Array(questions.length).fill(-1),
  );
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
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
  const review = useModuleNavigation(course.badge);
  if (finished)
    return (
      <>
        <Text style={tw`text-lg leading-8 mb-5`}>{t("courseCompleted")}</Text>
        <Button label={t("moduleDone")} onPress={review} />
      </>
    );
  if (!quizDue || actionError === "review_lessons")
    return (
      <>
        <ErrorNotice code={actionError} />
        <Text style={tw`text-gray-600 leading-7 mb-5`}>
          {t("quizReviewRequired")}
        </Text>
        <Button label={t("reviewLessons")} onPress={review} />
      </>
    );
  if (actionError === "content_changed")
    return (
      <>
        <ErrorNotice code={actionError} />
        <Button label={t("reloadCourse")} onPress={reload} />
      </>
    );
  const question = questions[index];
  if (!question) return <EmptyCourse />;
  // Next moves through local questions; only the last answer sends the group.
  // Replacing this route with results prevents Back from reopening a submitted assessment.
  const submit = async () => {
    if (request.current || answers[index] < 0) return;
    if (index < questions.length - 1) {
      setIndex(Math.min(questions.length - 1, index + 1));
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setActionError(null);
    try {
      const attempt = await submitQuizGroup(
        course,
        answers,
        controller.signal,
        draw?.id,
      );
      if (attempt && !controller.signal.aborted && isCurrentSession())
        router.replace({
          pathname: "/badge-complete",
          params: { attempt: attempt.id, badge: course.badge },
        });
    } catch (e) {
      if (!controller.signal.aborted && isCurrentSession()) {
        const code = errorCode(e);
        setActionError(code);
        // Discard choices tied to rejected content/prerequisites. The learning hook
        // refreshes course state so the user can follow the server's current review boundary.
        if (code === "content_changed" || code === "review_lessons") {
          setAnswers(Array(questions.length).fill(-1));
          setIndex(0);
        }
      }
    } finally {
      if (!controller.signal.aborted) {
        request.current = null;
        setBusy(false);
      }
    }
  };
  return (
    <>
      {quiz && (
        <Text style={tw`text-gray-600 leading-7 mb-4`}>
          {language === "bn" ? quiz.titleBn : quiz.title}
        </Text>
      )}
      <ProgressBar progress={(index + 1) / questions.length} />
      <Text style={tw`text-gray-500 mt-4 mb-6`}>
        {t("questionOf", {
          current: formatNumber(index + 1),
          total: formatNumber(questions.length),
        })}
      </Text>
      <HeadingText style={tw`text-2xl leading-9 font-bold mb-6`}>
        {language === "bn" ? question.questionBn : question.questionText}
      </HeadingText>
      <View style={tw`gap-2 mb-6`}>
        {(language === "bn" ? question.optionsBn : question.options).map(
          (option, i) => (
            <ChoiceChip
              key={i}
              label={option}
              selected={answers[index] === i}
              onPress={() => {
                if (!request.current)
                  setAnswers((current) =>
                    current.map((answer, n) => (n === index ? i : answer)),
                  );
              }}
            />
          ),
        )}
      </View>
      <ErrorNotice code={actionError} />
      <View style={tw`gap-3 mt-4`}>
        <Button
          label={
            busy
              ? t("loading")
              : index === questions.length - 1
                ? t("finishQuiz")
                : t("nextQuestion")
          }
          disabled={busy || answers[index] < 0}
          onPress={() => void submit()}
        />
        {index > 0 && (
          <Button
            label={t("back")}
            variant="text"
            disabled={busy}
            onPress={() => setIndex(Math.max(0, index - 1))}
          />
        )}
      </View>
    </>
  );
}
