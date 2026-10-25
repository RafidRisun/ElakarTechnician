import {
  Button,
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
import { LessonBlocks } from "@/components/lesson-blocks";
import { useApp } from "@/context/app-context";
import { useI18n } from "@/context/i18n-context";
import { useCourse } from "@/hooks/use-course";
import { useModuleNavigation } from "@/hooks/use-module-navigation";
import { api, Course } from "@/lib/api";
import { courseProgress } from "@/lib/course-progress";
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { View } from "react-native";
import tw from "twrnc";

export default function LessonsScreen() {
  const { badge } = useLocalSearchParams<{ badge?: string }>();
  const { profile } = useApp();
  const { t, language } = useI18n();
  const { course, setCourse, loading, error, reload } = useCourse(badge);
  const back = useModuleNavigation(badge);
  if (!profile) return <SessionGate />;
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
      <Stack.Screen options={{ header: () => <TopNavigation onBack={back} /> }} />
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
      ) : error === "content_not_ready" ? (
        <EmptyCourse />
      ) : error ? (
        <>
          <ErrorNotice code={error} />
          <Button label={t("retry")} onPress={reload} />
        </>
      ) : (
        course && (
          <LessonReader
            key={[profile.id, badge, course.id, course.revision].join(":")}
            course={course}
            setCourse={setCourse}
            reload={reload}
          />
        )
      )}
    </Screen>
  );
}

function LessonReader({
  course,
  setCourse,
  reload,
}: {
  course: Course;
  setCourse: (course: Course) => void;
  reload: () => void;
}) {
  const { t, language, formatNumber } = useI18n();
  const router = useRouter();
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
      const revision =
        course.schemaVersion === 2
          ? "?revision=" + encodeURIComponent(course.revision ?? "")
          : "";
      const progress = await api<{ completed: number }>(
        "/courses/" + course.badge + "/lessons/" + index + revision,
        { method: "POST", signal: controller.signal },
      );
      if (!controller.signal.aborted) {
        setCourse({ ...course, completed: progress.completed });
        back();
      }
    } catch (e) {
      if (!controller.signal.aborted) setActionError(errorCode(e));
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
        <Button
          label={t("moduleDone")}
          onPress={back}
        />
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
