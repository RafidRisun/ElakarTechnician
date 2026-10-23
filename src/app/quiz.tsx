import {
  AppText as Text,
  Button,
  ChoiceChip,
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
import { api, Attempt } from "@/lib/api";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import tw from "twrnc";

export default function QuizScreen() {
  const { badge } = useLocalSearchParams<{ badge?: string }>();
  const { profile } = useApp();
  const { t, language, formatNumber } = useI18n();
  const router = useRouter();
  const { course, loading, error, reload } = useCourse(badge);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<number[]>(Array(10).fill(-1));
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  if (!profile) return <SessionGate />;
  const question = course?.questions[index];
  const submit = async () => {
    if (index < 9) {
      setIndex(index + 1);
      return;
    }
    setBusy(true);
    setActionError(null);
    try {
      const attempt = await api<Attempt>("/courses/" + badge + "/quiz", {
        method: "POST",
        body: { answers },
      });
      router.replace({
        pathname: "/badge-complete",
        params: { attempt: attempt.id },
      });
    } catch (e) {
      setActionError(errorCode(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen scroll>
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
      ) : course && course.completed !== course.lessonCount ? (
        <>
          <Text style={tw`text-gray-600 leading-6 mb-5`}>
            {t("quizFailedDetail")}
          </Text>
          <Button
            label={t("reviewLessons")}
            onPress={() =>
              router.replace({ pathname: "/lessons", params: { badge } })
            }
          />
        </>
      ) : (
        question && (
          <>
            <ProgressBar progress={(index + 1) / 10} />
            <Text style={tw`text-gray-500 mt-4 mb-6`}>
              {t("questionOf", {
                current: formatNumber(index + 1),
                total: formatNumber(10),
              })}
            </Text>
            <HeadingText style={tw`text-2xl font-bold mb-6`}>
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
                      if (!busy)
                        setAnswers((current) =>
                          current.map((answer, n) =>
                            n === index ? i : answer,
                          ),
                        );
                    }}
                  />
                ),
              )}
            </View>
            <ErrorNotice code={actionError} />
            {actionError === "review_lessons" && (
              <Button
                label={t("reviewLessons")}
                variant="secondary"
                onPress={() =>
                  router.replace({ pathname: "/lessons", params: { badge } })
                }
              />
            )}
            <View style={tw`gap-3 mt-4`}>
              <Button
                label={
                  busy
                    ? t("loading")
                    : index === 9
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
                  onPress={() => setIndex(index - 1)}
                />
              )}
            </View>
          </>
        )
      )}
    </Screen>
  );
}
