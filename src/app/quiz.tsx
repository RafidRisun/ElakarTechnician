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
import {
  EmptyCourse,
  errorCode,
  ErrorNotice,
  Loading,
  SessionGate,
} from "@/components/feedback";
import { useApp } from "@/context/app-context";
import { useI18n } from "@/context/i18n-context";
import { useCourse } from "@/hooks/use-course";
import { useModuleNavigation } from "@/hooks/use-module-navigation";
import { api, Attempt, Course } from "@/lib/api";
import { courseProgress } from "@/lib/course-progress";
import {
  Stack,
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
} from "expo-router";
import { useCallback, useRef, useState } from "react";
import { View } from "react-native";
import tw from "twrnc";

export default function QuizScreen() {
  const { badge } = useLocalSearchParams<{ badge?: string }>();
  const { profile } = useApp();
  const { t } = useI18n();
  const { course, loading, error, reload } = useCourse(badge);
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
      ) : error === "content_not_ready" ? (
        <EmptyCourse />
      ) : error ? (
        <>
          <ErrorNotice code={error} />
          <Button label={t("retry")} onPress={reload} />
        </>
      ) : (
        course && (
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
        )
      )}
    </Screen>
  );
}

function CourseAssessment({
  course,
  reload,
}: {
  course: Course;
  reload: () => void;
}) {
  const { t, language, formatNumber } = useI18n();
  const router = useRouter();
  const { quiz, finished, quizDue } = courseProgress(course);
  const questions =
    course.schemaVersion === 2 ? (quiz?.questions ?? []) : course.questions;
  const [index, setIndex] = useState(0);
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
      const path =
        "/courses/" +
        course.badge +
        (quiz ? "/quizzes/" + encodeURIComponent(quiz.id) : "/quiz");
      const attempt = await api<Attempt>(path, {
        method: "POST",
        body: quiz ? { answers, revision: course.revision } : { answers },
        signal: controller.signal,
      });
      if (!controller.signal.aborted)
        router.replace({
          pathname: "/badge-complete",
          params: { attempt: attempt.id, badge: course.badge },
        });
    } catch (e) {
      if (!controller.signal.aborted) {
        const code = errorCode(e);
        setActionError(code);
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
