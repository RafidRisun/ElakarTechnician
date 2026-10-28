/**
 * One Back action for learning headers and focused Android hardware Back.
 * It dismisses to the module hub, or profile when leaving the hub or lacking a valid badge.
 */
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback } from "react";
import { BackHandler } from "react-native";

// Removing the lesson/quiz stack also prevents returning to a submitted quiz.
export function useModuleNavigation(badge?: string, toProfile = false) {
  const router = useRouter();
  const back = useCallback(() => {
    if (!toProfile && (badge === "safety" || badge === "fundamental")) {
      router.dismissTo({ pathname: "/badge-intro", params: { badge } });
    } else {
      router.dismissTo("/profile");
    }
  }, [badge, router, toProfile]);
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        () => {
          back();
          return true;
        },
      );
      return () => subscription.remove();
    }, [back]),
  );
  return back;
}
