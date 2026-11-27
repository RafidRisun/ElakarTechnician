/**
 * Expo Router entry for the assessment for the next required quiz group.
 * The URL stays here; feature code owns the screen/workflow so routing files do not duplicate its behavior.
 */
import { useLocalSearchParams } from "expo-router";
import QuizScreen from "@/features/learning/quiz-screen";
import SafetyPilotScreen from "@/features/learning/safety-pilot-screen";

export default function QuizRoute() {
  const { badge, pilot } = useLocalSearchParams<{
    badge?: string;
    pilot?: string;
  }>();
  return badge === "safety" && pilot === "1" ? (
    <SafetyPilotScreen />
  ) : (
    <QuizScreen />
  );
}
