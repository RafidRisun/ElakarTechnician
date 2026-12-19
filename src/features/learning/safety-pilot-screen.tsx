import { Stack } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { type ComponentRef, useEffect, useRef } from "react";
import { AccessibilityInfo, Platform, ScrollView, View } from "react-native";
import tw from "twrnc";
import {
  AppText,
  AppTextInput,
  Button,
  colors,
  HeadingText,
  ProgressBar,
  Screen,
  TopNavigation,
} from "@/components/app-ui";
import { ErrorNotice, Loading } from "@/components/feedback";
import { useI18n } from "@/context/i18n-context";
import { useProviderSession } from "@/features/auth/provider-session";
import { SessionGate } from "@/features/auth/session-gate";
import { useModuleNavigation } from "./use-module-navigation";
import { useSafetyPilot } from "./use-safety-pilot";

export default function SafetyPilotScreen() {
  const { profile, generation } = useProviderSession();
  const back = useModuleNavigation("safety");
  const headerHeight = useHeaderHeight();
  if (!profile) return <SessionGate />;
  return (
    <Screen keyboard keyboardVerticalOffset={headerHeight}>
      <Stack.Screen
        options={{ header: () => <TopNavigation onBack={back} /> }}
      />
      <Practice key={`${generation}:${profile.id}`} providerId={profile.id} />
    </Screen>
  );
}

function Practice({ providerId }: { providerId: string }) {
  const { language, t, formatNumber } = useI18n();
  const practice = useSafetyPilot(providerId);
  const { session, step, turn } = practice;
  const thread = useRef<ComponentRef<typeof ScrollView>>(null);
  const current = step === "answer" ? session?.turns[turn - 1] : null;
  const done = step === "result";
  const exhausted = practice.error === "pilot_exhausted";
  const send = !!current && !exhausted && !practice.readError;
  const questionNumber = (n: number) =>
    t("questionOf", { current: formatNumber(n), total: formatNumber(5) });
  const score =
    done && session?.score != null
      ? t("pilotScore", {
          score: formatNumber(session.score),
          total: formatNumber(5),
        })
      : null;
  const announcement = current?.question[language] || score;
  useEffect(() => {
    if (Platform.OS === "ios" && announcement)
      AccessibilityInfo.announceForAccessibility(announcement);
  }, [announcement, turn]);

  const action =
    exhausted || done
      ? "pilotAgain"
      : step === "start"
        ? "pilotStart"
        : "pilotResume";

  return (
    <>
      <View style={tw`gap-2 pb-3 pt-4 border-b border-gray-200`}>
        <HeadingText style={tw`text-2xl font-bold text-gray-950`}>
          {t("pilotOpen")}
        </HeadingText>
        {turn > 0 && (
          <>
            <AppText
              accessibilityLiveRegion="polite"
              style={tw`text-sm text-gray-600`}
            >
              {score ?? questionNumber(turn)}
            </AppText>
            <ProgressBar progress={turn / 5} />
          </>
        )}
      </View>
      {practice.loading ? (
        <Loading />
      ) : (
        <>
          <ScrollView
            ref={thread}
            style={tw`flex-1`}
            contentContainerStyle={tw`gap-4 py-4`}
            keyboardShouldPersistTaps="handled"
            onContentSizeChange={() => {
              if (!done) thread.current?.scrollToEnd({ animated: false });
            }}
          >
            {!turn && (
              <View
                style={tw`max-w-xl gap-2 rounded-2xl rounded-tl-sm bg-gray-100 px-4 py-3`}
              >
                <AppText style={tw`text-base leading-6 text-gray-900`}>
                  {t("pilotIntro")}
                </AppText>
                <AppText style={tw`text-sm leading-5 text-gray-600`}>
                  {t("pilotBadgeNote")}
                </AppText>
              </View>
            )}
            {session?.turns.map((item, index) => {
              const grade = session.grades?.[index];
              return (
                <View key={`${session.id}:${index}`} style={tw`gap-2`}>
                  <View
                    style={tw`max-w-[88%] self-start rounded-2xl rounded-tl-sm bg-gray-100 px-4 py-3`}
                  >
                    <AppText style={tw`text-base leading-6 text-gray-950`}>
                      {item.question[language]}
                    </AppText>
                  </View>
                  {item.answer !== null && <ReplyBubble text={item.answer} />}
                  {grade && (
                    <View
                      style={tw`max-w-[88%] self-start gap-1 rounded-2xl rounded-tl-sm border border-gray-200 px-4 py-3`}
                    >
                      <AppText
                        style={[tw`font-bold`, { color: colors.accent }]}
                      >
                        {t(grade.credit ? "pilotCredit" : "pilotNoCredit")}
                      </AppText>
                      {!!grade.quote && (
                        <AppText style={tw`text-sm text-gray-600`}>
                          “{grade.quote}”
                        </AppText>
                      )}
                      <AppText style={tw`text-base leading-6 text-gray-900`}>
                        {grade.reason[language]}
                      </AppText>
                    </View>
                  )}
                </View>
              );
            })}
            {practice.busy && send && practice.text.trim() !== "" && (
              <ReplyBubble text={practice.text.trim()} />
            )}
            {practice.busy && !done && (
              <AppText
                accessibilityLiveRegion="polite"
                style={tw`self-start rounded-2xl rounded-tl-sm bg-gray-100 px-4 py-3 text-sm text-gray-600`}
              >
                {t(turn === 5 ? "pilotGrading" : "pilotThinking")}
              </AppText>
            )}
          </ScrollView>
          <View style={tw`gap-2 border-t border-gray-200 bg-white py-3`}>
            <ErrorNotice code={practice.readError ?? practice.error} />
            {practice.readError ? (
              <Button label={t("retry")} onPress={practice.reload} />
            ) : send ? (
              <View style={tw`flex-row items-end gap-2`}>
                <AppTextInput
                  accessibilityLabel={t("pilotReply")}
                  placeholder={t("pilotReply")}
                  placeholderTextColor={colors.muted}
                  value={practice.text}
                  onChangeText={practice.setText}
                  editable={!practice.busy}
                  multiline
                  maxLength={1500}
                  style={tw`min-h-14 max-h-28 flex-1 rounded-2xl border border-gray-200 bg-gray-50 px-3 py-3 text-base text-gray-950`}
                />
                <Button
                  label={t("pilotSend")}
                  onPress={practice.write}
                  disabled={practice.locked || !practice.text.trim()}
                />
              </View>
            ) : (
              <Button
                label={practice.busy ? t("loading") : t(action)}
                onPress={practice.write}
                disabled={practice.locked}
                variant={done ? "secondary" : "primary"}
              />
            )}
          </View>
        </>
      )}
    </>
  );
}

function ReplyBubble({ text }: { text: string }) {
  return (
    <View
      style={[
        tw`max-w-[88%] self-end rounded-2xl rounded-br-sm px-4 py-3`,
        { backgroundColor: colors.accentSoft },
      ]}
    >
      <AppText style={tw`text-base leading-6 text-gray-950`}>{text}</AppText>
    </View>
  );
}
