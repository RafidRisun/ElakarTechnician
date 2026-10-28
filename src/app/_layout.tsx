/**
 * Application entry layout: load local fonts, then make language, Query cache and provider session available to every route.
 * The order matters: the session provider reads from Query, and screens/header text read the language context.
 */
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";

import { TopNavigation } from "@/components/app-ui";
import { fontAssets } from "@/constants/fonts";
import { ProviderSessionProvider } from "@/features/auth/provider-session";
import { I18nProvider } from "@/context/i18n-context";
import { QueryProvider } from "@/lib/query/query-provider";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  // Hold the splash until local fonts are ready (or loading has failed), avoiding
  // a first render that jumps between fallback and branded font measurements.
  const [fontsLoaded, fontError] = useFonts(fontAssets);

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontError, fontsLoaded]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    // These providers outlive individual routes. Nested feature layouts can then
    // own shorter-lived drafts without recreating the language/cache/session.
    <I18nProvider>
      <QueryProvider>
        <ProviderSessionProvider>
          <StatusBar style="dark" />
          <Stack
            screenOptions={({ route }) => ({
              animation: "slide_from_right",
              contentStyle: { backgroundColor: "#ffffff" },
              headerShown: route.name !== "index" && route.name !== "admin",
              headerTransparent: false,
              header: () => (
                <TopNavigation showBack={route.name !== "choose"} />
              ),
            })}
          />
        </ProviderSessionProvider>
      </QueryProvider>
    </I18nProvider>
  );
}
