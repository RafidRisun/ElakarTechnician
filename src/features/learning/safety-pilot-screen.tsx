import { Stack } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { useEffect } from "react";
import { AccessibilityInfo, Platform, View } from "react-native";
import tw from "twrnc";
import {
  AppText,
  Button,
  Field,
  Header,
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
  const { t } = useI18n();
  const back = useModuleNavigation("safety");
  const headerHeight = useHeaderHeight();
  if (!profile) return <SessionGate />;
  return (
    <Screen scroll keyboard keyboardVerticalOffset={headerHeight}>
      <Stack.Screen
        options={{ header: () => <TopNavigation onBack={back} /> }}
      />
      <Header title={t("pilotTitle")} />
      <Practice key={`${generation}:${profile.id}`} providerId={profile.id} />
    </Screen>
  );
}

function Practice({ providerId }: { providerId: string }) {
  const { language, t, formatNumber } = useI18n();
  const practice = useSafetyPilot(providerId);
  const { session, step, turn } = practice;
  const current = step === "answer" ? session?.turns[turn - 1] : null;
  const question = current?.question[language];
  const questionNumber = (n: number) =>
    t("questionOf", { current: formatNumber(n), total: formatNumber(5) });
  const done = step === "result";
  const score =
    done && session
      ? t("pilotScore", {
          score: formatNumber(session.score!),
          total: formatNumber(5),
        })
      : null;
  const announcement = question || score;
  useEffect(() => {
    if (Platform.OS === "ios" && announcement)
      AccessibilityInfo.announceForAccessibility(announcement);
  }, [announcement, turn]);

  if (practice.loading) return <Loading />;
  const exhausted = practice.error === "pilot_exhausted";
  const send = !!current && !exhausted;
  const history = session?.turns.filter((item) => item.answer !== null) ?? [];
  const action =
    exhausted || done
      ? "pilotAgain"
      : send
        ? "pilotSend"
        : step === "start"
          ? "pilotStart"
          : "pilotResume";
  return (
    <View style={tw`gap-4 pb-5`}>
      <AppText style={tw`text-base leading-6 text-gray-700`}>
        {t("pilotIntro")}
      </AppText>
      <AppText style={tw`text-sm leading-6 text-gray-600`}>
        {t("pilotPrivacy")}
      </AppText>
      {current && (
        <View style={tw`gap-3 mt-2`}>
          <ProgressBar progress={turn / 5} />
          <AppText style={tw`text-gray-600`}>{questionNumber(turn)}</AppText>
          <HeadingText
            accessibilityLiveRegion="polite"
            style={tw`text-xl leading-8 font-bold`}
          >
            {question}
          </HeadingText>
          {send && (
            <Field
              label={t("pilotReply")}
              value={practice.text}
              multiline
              maxLength={1500}
              editable={!practice.busy}
              onChangeText={practice.setText}
            />
          )}
        </View>
      )}
      {score && (
        <HeadingText
          accessibilityLiveRegion="polite"
          style={tw`text-2xl font-bold`}
        >
          {score}
        </HeadingText>
      )}
      <ErrorNotice code={practice.readError ?? practice.error} />
      {practice.readError ? (
        <Button label={t("retry")} onPress={practice.reload} />
      ) : (
        <Button
          label={practice.busy ? t("loading") : t(action)}
          onPress={practice.write}
          disabled={practice.locked || (send && !practice.text.trim())}
          variant={done ? "secondary" : "primary"}
        />
      )}
      {history.length > 0 && !done && (
        <HeadingText style={tw`mt-2 text-lg font-bold`}>
          {t("pilotHistory")}
        </HeadingText>
      )}
      {history.map((item, index) => {
        const grade = done ? session?.grades?.[index] : null;
        return (
          <View key={index} style={tw`gap-2 border-t border-gray-200 pt-4`}>
            <AppText style={tw`text-sm text-gray-600`}>
              {questionNumber(index + 1)}
            </AppText>
            <HeadingText style={tw`text-base leading-7 font-semibold`}>
              {item.question[language]}
            </HeadingText>
            <AppText style={tw`bg-gray-50 px-3 py-2 text-base leading-7`}>
              {item.answer}
            </AppText>
            {grade && (
              <>
                <AppText style={tw`font-bold text-base`}>
                  {t(grade.credit ? "pilotCredit" : "pilotNoCredit")}
                </AppText>
                {!!grade.quote && (
                  <AppText style={tw`text-gray-600`}>“{grade.quote}”</AppText>
                )}
                <AppText style={tw`text-base leading-7`}>
                  {grade.reason[language]}
                </AppText>
              </>
            )}
          </View>
        );
      })}
    </View>
  );
}
