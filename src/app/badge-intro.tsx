import { AppText as Text, Button, Header, InfoRow, Screen } from "@/components/app-ui";
import {
  EmptyCourse,
  ErrorNotice,
  Loading,
  SessionGate,
} from "@/components/feedback";
import { useApp } from "@/context/app-context";
import { useI18n } from "@/context/i18n-context";
import { badgeDetails } from "@/data/app-data";
import { useCourse } from "@/hooks/use-course";
import { useLocalSearchParams, useRouter } from "expo-router";
import { View } from "react-native";
import tw from "twrnc";

export default function BadgeIntroScreen() {
  const { badge } = useLocalSearchParams<{ badge?: string }>();
  const { profile } = useApp();
  const { t, language, formatNumber } = useI18n();
  const router = useRouter();
  const { course, loading, error, reload } = useCourse(badge);
  if (!profile) return <SessionGate />;
  const detail =
    badge === "safety" || badge === "fundamental" ? badgeDetails[badge] : null;
  return (
    <Screen scroll>
      <Header
        title={
          detail
            ? language === "bn"
              ? detail.titleBn
              : detail.title
            : t("yourBadges")
        }
        subtitle={t("learningRules")}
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
          <>
            <InfoRow
              icon="▤"
              title={t("lessonCount", {
                count: formatNumber(course.lessonCount),
              })}
              detail={language === "bn" ? course.titleBn : course.title}
            />
            <InfoRow
              icon="✓"
              title={t("courseQuizCount", {
                groups: formatNumber(course.schemaVersion === 2 ? course.quizzes?.length ?? 0 : 1),
                questions: formatNumber(course.questionCount ?? course.questions.length),
              })}
              detail={t("learningRules")}
            />
            <View style={tw`bg-amber-50 p-5 my-6`}>
              <Text style={tw`text-amber-900 leading-6`}>
                {t("demoPaymentNotice")}
              </Text>
            </View>
            <Button
              label={t("studyModule")}
              onPress={() =>
                router.push({ pathname: "/lessons", params: { badge } })
              }
            />
          </>
        )
      )}
    </Screen>
  );
}
