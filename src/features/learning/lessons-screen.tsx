/**
 * Protected lesson reader following the course-derived review boundary. Successful
 * review returns to the module; stale publication/prerequisite errors require refreshed data.
 */
import { SessionGate } from "@/features/auth/session-gate";
import {
  Button,
  Header,
  HeadingText,
  ProgressBar,
  Screen,
  AppText as Text,
  TopNavigation,
} from "@/components/app-ui";
import { errorCode } from "@/lib/http/api-error";
import { EmptyCourse, ErrorNotice, Loading } from "@/components/feedback";
import { LessonBlocks } from "@/components/lesson-blocks";
import { useProviderSession } from "@/features/auth/provider-session";
import { useI18n } from "@/context/i18n-context";
import { useCourse } from "./use-course";
import { useModuleNavigation } from "./use-module-navigation";
import { useLearningActions } from "./use-learning-resources";
import { Course } from "@/features/learning/learning-model";
import { courseProgress } from "./course-progress";
import {
  Stack,
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
} from "expo-router";
import { useCallback, useRef, useState } from "react";
import { View } from "react-native";
import tw from "twrnc";

export default function LessonsScreen() {
  const { badge } = useLocalSearchParams<{ badge?: string }>();
  const { profile } = useProviderSession();
  const { t, language } = useI18n();
  const { course, loading, error, reload } = useCourse(badge);
  const back = useModuleNavigation(badge);
  if (!profile) return <SessionGate />;
  // Key the scroll container by derived lesson index as well as account/revision.
  // A new long lesson starts at the top; becoming quiz-ready on the same lesson keeps scroll.
  return (
    <Screen
      key={
        course
          ? [
              profile.id,
              course.id,
              course.revision,
              courseProgress(course).lessonIndex,
            ].join(":")
          : "loading"
      }
      scroll
    >
      <Stack.Screen
        options={{ header: () => <TopNavigation onBack={back} /> }}
      />
      <Header
        title={t("studyModule")}
        subtitle={
          course
            ? language === "bn"
              ? course.titleBn
              : course.title
            : undefined
        }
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
      ) : (
        course && (
          <>
            <ErrorNotice code={error} />
            <LessonReader
              key={[profile.id, badge, course.id, course.revision].join(":")}
              course={course}
              reload={reload}
            />
          </>
        )
      )}
    </Screen>
  );
}

function LessonReader({
  course,
  reload,
}: {
  course: Course;
  reload: () => void;
}) {
  const { t, language, formatNumber } = useI18n();
  const router = useRouter();
  const { completeLesson, isCurrentSession } = useLearningActions();
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null);
  const back = useModuleNavigation(course.badge);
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
  const {
    quiz,
    finished,
    quizDue,
    lessonIndex: index,
  } = courseProgress(course);
  const lesson = course.lessons[index];
  // A due quiz is a navigation transition, not another completion write. Other
  // submissions use one controller and return only while the captured session is current.
  const complete = async () => {
    if (
      request.current ||
      actionError === "content_changed" ||
      actionError === "review_lessons"
    )
      return;
    if (quizDue) {
      router.replace({ pathname: "/quiz", params: { badge: course.badge } });
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setActionError(null);
    try {
      const progress = await completeLesson(course, index, controller.signal);
      if (progress && !controller.signal.aborted && isCurrentSession()) {
        back();
      }
    } catch (e) {
      if (!controller.signal.aborted && isCurrentSession())
        setActionError(errorCode(e));
    } finally {
      if (!controller.signal.aborted) {
        request.current = null;
        setBusy(false);
      }
    }
  };
  if (finished)
    return (
      <>
        <Text style={tw`text-lg leading-8 mb-5`}>{t("courseCompleted")}</Text>
        <Button label={t("moduleDone")} onPress={back} />
      </>
    );
  if (!lesson) return <EmptyCourse />;
  return (
    <>
      <ProgressBar progress={course.completed / course.lessonCount} />
      <Text style={tw`text-gray-500 mt-4 mb-6`}>
        {t("lessonOf", {
          current: formatNumber(index + 1),
          total: formatNumber(course.lessonCount),
        })}
      </Text>
      <View style={tw`bg-gray-50 p-5 gap-5 mb-6`}>
        <HeadingText style={tw`text-2xl leading-9 font-bold`}>
          {language === "bn" ? lesson.titleBn : lesson.title}
        </HeadingText>
        {lesson.blocks?.length ? (
          <LessonBlocks blocks={lesson.blocks} />
        ) : (
          <Text style={tw`text-lg leading-8 text-gray-700`}>
            {language === "bn" ? lesson.bodyBn : lesson.body}
          </Text>
        )}
      </View>
      {quiz && (
        <Text style={tw`text-gray-600 leading-7 mb-5`}>
          {t("groupQuizContext", {
            title: language === "bn" ? quiz.titleBn : quiz.title,
            count: formatNumber(quiz.lessonIds.length),
          })}
        </Text>
      )}
      <ErrorNotice code={actionError} />
      {actionError === "content_changed" || actionError === "review_lessons" ? (
        <Button label={t("reloadCourse")} onPress={reload} />
      ) : (
        <Button
          label={
            busy ? t("loading") : quizDue ? t("startQuiz") : t("completeLesson")
          }
          disabled={busy}
          onPress={() => void complete()}
        />
      )}
    </>
  );
}
