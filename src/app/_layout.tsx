import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";

import { TopNavigation } from "@/components/app-ui";
import { fontAssets } from "@/constants/fonts";
import { AppProvider } from "@/context/app-context";
import { I18nProvider } from "@/context/i18n-context";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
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
    <I18nProvider>
      <AppProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={({ route }) => ({
            animation: "slide_from_right",
            contentStyle: { backgroundColor: "#ffffff" },
            headerShown: route.name !== "index" && route.name !== "admin",
            headerTransparent: false,
            header: () => <TopNavigation showBack={route.name !== "choose"} />,
          })}
        />
      </AppProvider>
    </I18nProvider>
  );
}
