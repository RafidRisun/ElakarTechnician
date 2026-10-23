import {
  AppText as Text,
  Button,
  Header,
  HeadingText,
  ProgressBar,
  Screen,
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
import { api } from "@/lib/api";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import tw from "twrnc";

export default function LessonsScreen() {
  const { badge } = useLocalSearchParams<{ badge?: string }>();
  const { profile } = useApp();
  const { t, language, formatNumber } = useI18n();
  const router = useRouter();
  const { course, setCourse, loading, error, reload } = useCourse(badge);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  if (!profile) return <SessionGate />;
  const index = course ? Math.min(course.completed, course.lessonCount - 1) : 0;
  const lesson = course?.lessons[index];
  const complete = async () => {
    if (!course) return;
    if (course.completed === course.lessonCount) {
      router.push({ pathname: "/quiz", params: { badge } });
      return;
    }
    setBusy(true);
    setActionError(null);
    try {
      const progress = await api<{ completed: number }>(
        "/courses/" + badge + "/lessons/" + index,
        { method: "POST" },
      );
      setCourse({ ...course, completed: progress.completed });
    } catch (e) {
      setActionError(errorCode(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen scroll>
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
        course &&
        lesson && (
          <>
            <ProgressBar progress={course.completed / course.lessonCount} />
            <Text style={tw`text-gray-500 mt-4 mb-6`}>
              {t("lessonOf", {
                current: formatNumber(index + 1),
                total: formatNumber(course.lessonCount),
              })}
            </Text>
            <View style={tw`bg-gray-50 p-6 gap-5 mb-6`}>
              <HeadingText style={tw`text-2xl font-bold`}>
                {language === "bn" ? lesson.titleBn : lesson.title}
              </HeadingText>
              <Text style={tw`text-lg leading-8 text-gray-700`}>
                {language === "bn" ? lesson.bodyBn : lesson.body}
              </Text>
            </View>
            <ErrorNotice code={actionError} />
            <Button
              label={
                busy
                  ? t("loading")
                  : course.completed === course.lessonCount
                    ? t("startQuiz")
                    : t("completeLesson")
              }
              onPress={() => void complete()}
              disabled={busy}
            />
          </>
        )
      )}
    </Screen>
  );
}
