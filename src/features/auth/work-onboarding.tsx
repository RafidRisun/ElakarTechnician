/**
 * Renders the three guest Work introductions from one step definition. Session
 * restoration decides whether to show an introduction or send a provider to profile.
 */
import { Image } from "expo-image";
import { useIsFocused, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  Platform,
  Pressable,
  Text as NativeText,
  View,
  useWindowDimensions,
} from "react-native";
import tw from "twrnc";

import {
  AppText,
  Button,
  HeadingText,
  Screen,
  colors,
} from "@/components/app-ui";
import { useProviderSession } from "@/features/auth/provider-session";
import { useI18n } from "@/context/i18n-context";
import { ErrorNotice, Loading } from "@/components/feedback";

// This screen's blue descriptions use a body face without changing shared AppText.
const bodyFont = {
  fontFamily: Platform.select({
    android: "sans-serif",
    web: "Arial, Helvetica, sans-serif",
    default: "Arial",
  }),
};

const steps = [
  {
    title: "registerTitle",
    detail: "registerDetail",
    image: require("@/assets/images/onboarding/register.png"),
  },
  {
    title: "nearbyCallsTitle",
    detail: "nearbyCallsDetail",
    image: require("@/assets/images/onboarding/nearby calls.png"),
  },
  {
    title: "trustTitle",
    detail: "trustDetail",
    image: require("@/assets/images/onboarding/badge.png"),
  },
] as const;

export function WorkOnboarding({ step }: { step: 0 | 1 | 2 }) {
  const router = useRouter();
  const focused = useIsFocused();
  const { profile, loading, authError, refresh } = useProviderSession();
  const [retrying, setRetrying] = useState(false);
  const { language, t } = useI18n();
  const { width } = useWindowDimensions();
  const item = steps[step];
  const last = step === 2;
  const label = last ? t("getStarted") : t("onboardingNext");

  // Wait for a known account outcome before showing guest content. Only the
  // focused retained stack screen may redirect a returning provider.
  useEffect(() => {
    if (focused && !loading && !authError && profile)
      router.replace("/profile");
  }, [focused, loading, authError, profile, router]);

  if (loading || retrying)
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  if (authError)
    return (
      <Screen>
        <ErrorNotice code={authError} />
        <Button
          label={t("retry")}
          onPress={() => {
            if (retrying) return;
            setRetrying(true);
            void refresh().finally(() => setRetrying(false));
          }}
        />
      </Screen>
    );
  if (profile)
    return (
      <Screen>
        <Loading />
      </Screen>
    );

  function advance() {
    if (last) {
      router.push("/auth");
    } else {
      router.push(step === 0 ? "/work/nearby" : "/work/badges");
    }
  }

  return (
    <Screen
      scroll
      contentStyle={[
        tw`px-0 pb-12 flex items-center justify-center`,
        { maxWidth: 520 },
      ]}
    >
      <View
        testID="onboarding-image"
        style={[
          tw`w-full items-center justify-center`,
          { height: Math.min(width, 520) / 2.62 },
        ]}
      >
        <Image
          source={item.image}
          accessibilityLabel={t(item.title)}
          contentFit={last ? "contain" : "cover"}
          style={last ? tw`w-40 h-full` : tw`w-full h-full`}
        />
      </View>
      <View style={tw`px-8 items-center pt-6`}>
        <HeadingText
          testID="onboarding-title"
          accessibilityRole="header"
          style={[
            tw`text-center text-2xl font-bold leading-7`,
            { minHeight: 62 },
            language === "en" && tw`uppercase`,
          ]}
        >
          {t(item.title)}
        </HeadingText>
        <NativeText
          testID="onboarding-description"
          style={[
            tw`text-center text-sm leading-5 mt-5`,
            { color: colors.urmi, minHeight: 60 },
            language === "en" && bodyFont,
          ]}
        >
          {t(item.detail)}
        </NativeText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          onPress={advance}
          style={({ pressed }) => [
            tw`mt-6 items-center justify-center`,
            { backgroundColor: colors.urmi },
            last
              ? tw`min-h-12 max-w-full px-3 py-3 flex-row gap-5`
              : tw`h-14 w-14 rounded-full`,
            pressed && tw`opacity-50`,
          ]}
        >
          {last ? (
            <>
              <AppText accessible={false} style={tw`text-white text-xl`}>
                ✷
              </AppText>
              <AppText
                style={tw`text-white font-bold text-sm uppercase text-center flex-shrink`}
              >
                {label}
              </AppText>
              <AppText accessible={false} style={tw`text-white text-xl`}>
                ✷
              </AppText>
            </>
          ) : (
            <AppText
              accessible={false}
              style={[tw`text-white text-3xl leading-8`, bodyFont]}
            >
              ›
            </AppText>
          )}
        </Pressable>
      </View>
    </Screen>
  );
}
