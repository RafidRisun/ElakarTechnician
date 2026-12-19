/**
 * Presentational module checklist and percentage built from shared progress rules.
 * The hub supplies the next-action label/navigation and whether award recovery is ready.
 */
import { Image } from "expo-image";
import { Pressable, View } from "react-native";
import tw from "twrnc";

import { colors, HeadingText, AppText as Text } from "@/components/app-ui";
import { useI18n } from "@/context/i18n-context";
import type { BadgeType } from "@/domain/services";
import { Course } from "@/features/learning/learning-model";
import { moduleProgress } from "./course-progress";

function ProgressIcon({
  kind,
}: {
  kind: "done" | "pending" | "book" | "quiz";
}) {
  const color =
    kind === "done" ? "#009900" : kind === "pending" ? "#595959" : "#343743";
  const paths = {
    done: '<path d="m2 13 4 4L17 5m-7 12 3 2L23 7"/>',
    pending:
      '<path d="M5 2h14v4c0 3-4 4-7 6 3 2 7 3 7 6v4H5v-4c0-3 4-4 7-6-3-2-7-3-7-6V2Zm0 1h14M5 21h14M7 6h10M7 18h10"/>',
    book: '<path d="M12 5C9 2 4 3 2 3v16c4-1 7-1 10 2 3-3 6-3 10-2V3c-2 0-7-1-10 2Zm0 0v16"/>',
    quiz: '<path d="m15 3 6 6M3 21l6-2L22 6l-5-5L4 14l-1 7Z"/>',
  };
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths[kind]}</svg>`;
  return (
    <Image
      source={{ uri: "data:image/svg+xml;utf8," + encodeURIComponent(svg) }}
      style={tw`w-5 h-5`}
      accessible={false}
    />
  );
}

export function ModuleProgress({
  course,
  legacyQuizPassed = false,
  earned,
  label,
  disabled,
  onContinue,
}: {
  course: Course;
  legacyQuizPassed?: boolean;
  earned: boolean;
  label: string;
  disabled: boolean;
  onContinue: () => void;
}) {
  const { t, formatNumber, language } = useI18n();
  // The checklist and percentage share one calculation; combined lesson groups
  // contribute one quiz step rather than multiplying their weight by lesson count.
  const progress = moduleProgress(course, legacyQuizPassed);
  const badge: BadgeType = course.badge;
  const moduleName =
    course.schemaVersion === 3
      ? language === "bn"
        ? course.titleBn
        : course.title
      : t(badge === "safety" ? "moduleSafety" : "moduleFundamental");
  return (
    <>
      <View style={tw`items-center pt-5 pb-6`}>
        <Image
          source={
            badge === "safety"
              ? require("@/assets/images/badges/safety.png")
              : require("@/assets/images/badges/fundamentals.png")
          }
          style={tw`w-16 h-16`}
          contentFit="contain"
          accessibilityLabel={moduleName}
        />
      </View>
      <HeadingText
        accessibilityRole="header"
        style={tw`text-2xl font-bold text-center leading-8 mb-5`}
      >
        {t(earned ? "moduleEarnedTitle" : "moduleUnlockTitle", {
          module: moduleName,
        })}
      </HeadingText>
      <View testID="module-progress">
        <Text style={tw`text-sm font-bold mb-2`}>
          {t("moduleProgress", { percent: formatNumber(progress.percent) })}
        </Text>
        <View
          accessibilityRole="progressbar"
          accessibilityLabel={t("moduleProgressLabel")}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress.percent}
          style={tw`h-4 bg-[#BDBDBD] overflow-hidden`}
        >
          <View
            style={[tw`h-full bg-[#009900]`, { width: `${progress.percent}%` }]}
          />
        </View>
      </View>
      {course.schemaVersion === 3 ? (
        <View style={tw`gap-3 py-6`}>
          {course.lessons.map((lesson, index) => (
            <View
              key={lesson.id ?? index}
              style={tw`gap-2 p-3 border border-gray-200 rounded-lg`}
            >
              <Text style={tw`font-semibold text-gray-900`}>
                {language === "bn" ? lesson.titleBn : lesson.title}
              </Text>
              <View style={tw`flex-row flex-wrap gap-4`}>
                {(["lesson", "quiz"] as const).map((kind) => {
                  const done =
                    kind === "lesson"
                      ? progress.lessonDone[index]
                      : progress.quizDone[index];
                  const name = t(
                    kind === "lesson" ? "moduleLesson" : "moduleQuiz",
                    { number: formatNumber(index + 1) },
                  );
                  return (
                    <View
                      key={kind}
                      testID={`module-${kind}-${index + 1}`}
                      accessible
                      accessibilityLabel={`${name} · ${t(done ? "moduleCompleted" : "modulePending")}`}
                      style={tw`flex-row items-center gap-1.5`}
                    >
                      <ProgressIcon kind={done ? "done" : "pending"} />
                      <Text style={tw`text-sm text-gray-600`}>{name}</Text>
                    </View>
                  );
                })}
              </View>
            </View>
          ))}
        </View>
      ) : (
        <View style={tw`flex-row gap-5 mt-7 mb-6`}>
          {(["lesson", "quiz"] as const).map((kind) => {
            const statuses =
              kind === "lesson" ? progress.lessonDone : progress.quizDone;
            return (
              <View key={kind} style={tw`flex-1 min-w-0 gap-3`}>
                <View style={tw`flex-row items-center gap-2 mb-1`}>
                  <ProgressIcon kind={kind === "lesson" ? "book" : "quiz"} />
                  <Text
                    style={tw`text-sm font-bold text-[#343743] flex-shrink`}
                  >
                    {t(
                      kind === "lesson"
                        ? "moduleLessonCount"
                        : "moduleQuizCount",
                      { count: formatNumber(statuses.length) },
                    )}
                  </Text>
                </View>
                {statuses.map((done, index) => {
                  const name = t(
                    kind === "lesson" ? "moduleLesson" : "moduleQuiz",
                    { number: formatNumber(index + 1) },
                  );
                  const group =
                    kind === "quiz" ? course.quizzes?.[index] : undefined;
                  const covered = group?.lessonIds.map(
                    (id) =>
                      course.lessons.findIndex((lesson) => lesson.id === id) +
                      1,
                  );
                  return (
                    <View
                      key={index}
                      testID={`module-${kind}-${index + 1}`}
                      accessible
                      accessibilityLabel={`${name} · ${t(done ? "moduleCompleted" : "modulePending")}`}
                      style={tw`flex-row items-start gap-3 pl-2`}
                    >
                      <ProgressIcon kind={done ? "done" : "pending"} />
                      <View style={tw`flex-1 min-w-0 gap-1`}>
                        <Text
                          style={[
                            tw`text-sm leading-5`,
                            { color: done ? "#009900" : "#595959" },
                          ]}
                        >
                          {name}
                        </Text>
                        {covered && covered.length > 1 && (
                          <Text style={tw`text-xs leading-4 text-gray-500`}>
                            {t("moduleQuizLessons", {
                              range: `${formatNumber(covered[0])}–${formatNumber(covered[covered.length - 1])}`,
                            })}
                          </Text>
                        )}
                      </View>
                    </View>
                  );
                })}
              </View>
            );
          })}
        </View>
      )}
      <HeadingText
        style={tw`text-base font-bold text-center leading-6 mt-3 mb-8`}
      >
        {t(
          progress.finished
            ? earned
              ? "moduleEarnedHelp"
              : "moduleCompleteHelp"
            : earned
              ? "moduleReviewHelp"
              : "moduleProgressHelp",
        )}
      </HeadingText>
      <View style={tw`flex-1 justify-end pt-6 pb-2`}>
        <Pressable
          testID="module-next-step"
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ disabled }}
          onPress={onContinue}
          disabled={disabled}
          style={({ pressed }) => [
            tw`self-center flex-row items-center justify-between px-3 py-3 gap-5`,
            {
              backgroundColor: colors.urmi,
              width: 264,
              maxWidth: "100%",
              minHeight: 48,
            },
            (pressed || disabled) && tw`opacity-60`,
          ]}
        >
          <Text accessible={false} style={tw`text-white text-lg`}>
            ✷
          </Text>
          <Text
            style={tw`text-white text-base font-bold text-center flex-shrink`}
          >
            {label}
          </Text>
          <Text accessible={false} style={tw`text-white text-lg`}>
            ✷
          </Text>
        </Pressable>
      </View>
    </>
  );
}
