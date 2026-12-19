import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { useRef, useState, type ComponentRef } from "react";
import { ScrollView, View } from "react-native";
import tw from "twrnc";
import {
  AppText,
  AppTextInput,
  Button,
  HeadingText,
  ProgressBar,
  Screen,
  TopNavigation,
} from "@/components/app-ui";
import { EmptyCourse, ErrorNotice, Loading } from "@/components/feedback";
import { useI18n } from "@/context/i18n-context";
import { useProviderSession } from "@/features/auth/provider-session";
import { SessionGate } from "@/features/auth/session-gate";
import { api } from "@/lib/api";
import { errorCode } from "@/lib/http/api-error";
import { requestId } from "@/lib/http/request-id";
import { courseProgress } from "./course-progress";
import {
  applyQuizAttempt,
  learningKeys,
  refreshChangedCourse,
} from "./learning-cache";
import type { Attempt, Course, CourseQuiz } from "./learning-model";
import { useCourse } from "./use-course";
import { useModuleNavigation } from "./use-module-navigation";

type Bilingual = { en: string; bn: string };
type Conversation = {
  id: string;
  turns: { question: Bilingual; answer: string | null }[];
  grades: { credit: boolean; reason: Bilingual; block: number }[] | null;
  attempt: Attempt | null;
  stage: "generating" | "answer" | "grading" | "result";
};

export default function AiQuizScreen() {
  const { badge, quiz: requested } = useLocalSearchParams<{
    badge?: string;
    quiz?: string;
  }>();
  const { profile, generation } = useProviderSession();
  const { t } = useI18n();
  const back = useModuleNavigation(badge);
  const headerHeight = useHeaderHeight();
  const { course, loading, error } = useCourse(badge);
  if (!profile) return <SessionGate />;
  const progress = course && courseProgress(course);
  const quiz = requested
    ? course?.quizzes?.find((item) => item.id === requested)
    : progress?.quiz;
  return (
    <Screen keyboard keyboardVerticalOffset={headerHeight}>
      <Stack.Screen
        options={{ header: () => <TopNavigation onBack={back} /> }}
      />
      {loading ? (
        <Loading />
      ) : course?.schemaVersion === 3 && quiz ? (
        <ConversationScreen
          key={`${generation}:${profile.id}:${course.revision}:${quiz.id}`}
          course={course}
          quiz={quiz}
          ready={progress?.quiz?.id === quiz.id && progress.quizDue}
          back={back}
        />
      ) : error && error !== "content_not_ready" ? (
        <ErrorNotice code={error} />
      ) : (
        <>
          <EmptyCourse />
          <Button label={t("back")} onPress={back} />
        </>
      )}
    </Screen>
  );
}

function ConversationScreen({
  course,
  quiz,
  ready,
  back,
}: {
  course: Course;
  quiz: CourseQuiz;
  ready: boolean;
  back: () => void;
}) {
  const { t, language, formatNumber } = useI18n();
  const { profile, generation, isCurrentSession } = useProviderSession();
  const client = useQueryClient();
  const router = useRouter();
  const owner = { generation, providerId: profile!.id, isCurrentSession };
  const path = `/courses/${course.badge}/quizzes/${encodeURIComponent(quiz.id)}/conversation`;
  const revision = course.revision!;
  const key = [
    ...learningKeys(owner).course(course.badge),
    "conversation",
    revision,
    quiz.id,
  ] as const;
  const query = useQuery({
    queryKey: key,
    // Keep conversational text out of long-lived caches after navigation.
    gcTime: 0,
    queryFn: ({ signal }) =>
      api<{ session: Conversation | null }>(
        `${path}?revision=${encodeURIComponent(revision)}`,
        { signal },
      ),
  });
  const session = query.data?.session;
  const [draft, setDraft] = useState("");
  const [working, setWorking] = useState(false);
  const [gradedHere, setGradedHere] = useState(false);
  const [issue, setIssue] = useState<string | null>(null);
  const pending = useRef<{
    id: string;
    reply?: string;
    position?: number;
  } | null>(null);
  const locked = useRef(false);
  const thread = useRef<ComponentRef<typeof ScrollView>>(null);
  const turns = session?.turns ?? [];
  const current = session?.stage === "answer" ? turns.length - 1 : null;
  const result = session?.attempt;

  const write = async (kind: "start" | "reply" | "resume") => {
    if (locked.current) return;
    locked.current = true;
    setWorking(true);
    setIssue(null);
    const reply = draft.trim();
    if (kind === "reply" && current === null) {
      locked.current = false;
      setWorking(false);
      return;
    }
    const active = pending.current;
    const operation =
      kind === "reply" && active?.reply === reply && active.position === current
        ? active
        : kind === "start" && active && active.reply === undefined
          ? active
          : {
              id: requestId(),
              ...(kind === "reply" ? { reply, position: current! } : {}),
            };
    pending.current = operation;
    const requestPath =
      kind === "start" ? path : `${path}/${session!.id}/${kind}`;
    try {
      await client.cancelQueries({ queryKey: key, exact: true });
      const next = await api<Conversation>(requestPath, {
        method: "POST",
        body: {
          revision,
          requestId: operation.id,
          ...(kind === "reply" && { reply, position: current }),
        },
        timeoutMs: 70000,
      });
      if (!isCurrentSession()) return;
      client.setQueryData(key, { session: next });
      pending.current = null;
      if (kind === "reply") setDraft("");
      if (next.attempt) {
        setGradedHere(true);
        await applyQuizAttempt(client, owner, next.attempt);
      } else if (kind === "start") setGradedHere(false);
    } catch (error) {
      if (!isCurrentSession()) return;
      const code = errorCode(error);
      setIssue(code);
      if (code === "content_changed")
        void refreshChangedCourse(client, owner, course.badge);
      if (code !== "ai_private_reply" && code !== "ai_reply_required") {
        const saved = await query.refetch();
        if (
          kind === "reply" &&
          saved.data?.session?.turns[current!]?.answer === reply
        )
          setDraft("");
        if (saved.data?.session?.attempt && kind !== "start") {
          setGradedHere(true);
          await applyQuizAttempt(client, owner, saved.data.session.attempt);
        }
      }
    } finally {
      locked.current = false;
      setWorking(false);
    }
  };

  const continueAfterResult = () => {
    if (result?.qualifiesBadge && result.passed) {
      router.push({
        pathname: "/badge-complete",
        params: { badge: course.badge, attempt: result.id, payment: "1" },
      });
    } else {
      back();
    }
  };

  return (
    <>
      <View style={tw`gap-2 pb-3 pt-4 border-b border-gray-200`}>
        <HeadingText style={tw`text-2xl font-bold text-gray-950`}>
          {language === "bn" ? quiz.titleBn : quiz.title}
        </HeadingText>
        {!!turns.length && (
          <>
            <AppText accessibilityLiveRegion="polite">
              {result
                ? t("aiQuizScore", {
                    score: formatNumber(result.score),
                    total: formatNumber(5),
                  })
                : t("questionOf", {
                    current: formatNumber(turns.length),
                    total: formatNumber(5),
                  })}
            </AppText>
            <ProgressBar
              progress={turns.filter((turn) => turn.answer !== null).length / 5}
            />
          </>
        )}
      </View>
      {query.isPending ? (
        <Loading />
      ) : (
        <>
          <ScrollView
            ref={thread}
            style={tw`flex-1`}
            contentContainerStyle={tw`gap-4 pt-4 pb-3`}
            onContentSizeChange={() =>
              thread.current?.scrollToEnd({ animated: true })
            }
            keyboardShouldPersistTaps="handled"
          >
            {!session && !query.error && (
              <AppText style={tw`leading-6`}>{t("aiQuizIntro")}</AppText>
            )}
            {turns.map((turn, index) => {
              const grade = session?.grades?.[index];
              return (
                <View key={index} style={tw`gap-2`}>
                  <AppText
                    style={tw`rounded-xl p-3 bg-slate-100 leading-6`}
                    testID={`ai-question-${index}`}
                  >
                    {turn.question[language]}
                  </AppText>
                  {turn.answer !== null && (
                    <AppText
                      style={tw`self-end rounded-xl p-3 bg-blue-50 leading-6`}
                      testID={`ai-answer-${index}`}
                    >
                      {turn.answer}
                    </AppText>
                  )}
                  {grade && (
                    <View
                      style={tw`gap-1 border-l-2 border-slate-300 pl-3`}
                      testID={`ai-grade-${index}`}
                    >
                      <AppText style={tw`font-semibold`}>
                        {t(grade.credit ? "aiQuizCredit" : "aiQuizNoCredit")}
                      </AppText>
                      <AppText>{grade.reason[language]}</AppText>
                      <AppText style={tw`text-sm text-slate-600`}>
                        {t("aiEvidence", {
                          number: formatNumber(grade.block + 1),
                        })}
                      </AppText>
                    </View>
                  )}
                </View>
              );
            })}
            <ErrorNotice
              code={issue ?? (query.error ? errorCode(query.error) : null)}
            />
          </ScrollView>
          <View style={tw`gap-2 py-3 border-t border-gray-200`}>
            {query.error ? (
              <Button label={t("retry")} onPress={() => void query.refetch()} />
            ) : result && !result.passed && ready && !gradedHere ? (
              <Button
                label={t(working ? "loading" : "aiQuizAgain")}
                onPress={() => void write("start")}
                disabled={working}
              />
            ) : result ? (
              <Button
                label={t(
                  result.passed
                    ? result.qualifiesBadge
                      ? "modulePayment"
                      : "aiNext"
                    : "aiReread",
                )}
                onPress={continueAfterResult}
              />
            ) : current !== null ? (
              <>
                <AppText style={tw`text-sm text-gray-600`}>
                  {t("aiReplyPrivacy")}
                </AppText>
                <AppTextInput
                  accessibilityLabel={t("aiQuizReply")}
                  placeholder={t("aiQuizReply")}
                  value={draft}
                  onChangeText={setDraft}
                  editable={!working}
                  multiline
                  maxLength={1500}
                  testID="ai-reply"
                  style={tw`min-h-12 max-h-28 border border-gray-300 rounded-lg px-3 py-2`}
                />
                <Button
                  label={t(working ? "loading" : "aiQuizSend")}
                  onPress={() => void write("reply")}
                  disabled={working || !draft.trim()}
                />
              </>
            ) : session ? (
              <Button
                label={t(working ? "loading" : "aiQuizResume")}
                onPress={() => void write("resume")}
                disabled={working}
              />
            ) : ready ? (
              <Button
                label={t(working ? "loading" : "aiQuizStart")}
                onPress={() => void write("start")}
                disabled={working}
              />
            ) : (
              <Button label={t("aiReread")} onPress={back} />
            )}
          </View>
        </>
      )}
    </>
  );
}
